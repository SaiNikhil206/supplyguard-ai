import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { submitDecision } from '@/api/approvals';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { DEMO_PASSWORD, riskCaseDetail45, users } from '@/mocks/fixtures';
import { server } from '@/mocks/server';
import { setExecutionDelay } from '@/mocks/approvals';

const OPS = {
  id: 'USR-4',
  username: 'ops',
  full_name: 'Olivia Ops',
  email: 'ops@acme.example',
  role: 'OPS_MANAGER' as const,
  password: DEMO_PASSWORD,
};

beforeAll(() => {
  users.push(OPS);
});
afterAll(() => {
  users.splice(users.indexOf(OPS), 1);
});
beforeEach(() => setExecutionDelay(150));

const open = (path = '/approvals?case=RC-000045') => renderWithProviders({ path });
const button = (name: string | RegExp) => screen.findByRole('button', { name });

describe('Approval Center', () => {
  it('shows the pending queue and history', async () => {
    await loginAs('manager');
    open('/approvals');
    expect(await screen.findByRole('heading', { level: 1, name: 'Approval Center' })).toBeInTheDocument();
    const queue = await screen.findByRole('list', { name: 'Pending approvals' });
    expect(await within(queue).findByText('RC-000045')).toBeInTheDocument();
    expect(within(queue).getByText('Alternate supplier')).toBeInTheDocument();
    const history = screen.getByRole('table', { name: 'Decision history' });
    expect(await within(history).findByText('RC-000041')).toBeInTheDocument();
  });

  it('says so when a search matches nothing, without calling the queue empty', async () => {
    await loginAs('manager');
    open('/approvals');
    await screen.findByRole('list', { name: 'Pending approvals' });
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search queue' }), 'zzz');
    expect(screen.getByText('No cases match your search')).toBeInTheDocument();
    expect(screen.queryByText('No approvals waiting')).not.toBeInTheDocument();
  });

  it('says "No action details" for an option without a proposed action', async () => {
    const recommendations = riskCaseDetail45.recommendations.map((r) => ({ ...r, proposed_action: {} }));
    server.use(http.get('*/api/v1/risk-cases/RC-000045', () => HttpResponse.json({ ...riskCaseDetail45, recommendations })));
    await loginAs('manager');
    open();
    expect(await screen.findByRole('radio', { name: /Alternate supplier.*No action details/ })).toBeInTheDocument();
  });

  it('offers only the pending options of the latest round', async () => {
    const [first] = riskCaseDetail45.recommendations;
    const recommendations = [
      { ...first, id: 'REC-OLD', round: 1 },
      { ...first, id: 'REC-TURNED-DOWN', round: 2, status: 'CHANGES_REQUESTED' as const },
      { ...first, id: 'REC-NEW', rank: 2, round: 2 },
    ];
    server.use(http.get('*/api/v1/risk-cases/RC-000045', () => HttpResponse.json({ ...riskCaseDetail45, recommendations })));
    await loginAs('manager');
    open();
    expect(await screen.findByRole('radio', { name: /REC-NEW/ })).toBeChecked();
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });

  it('tells a viewer once why there is nothing to decide', async () => {
    await loginAs('viewer');
    open();
    const approve = await button('Approve');
    expect(screen.getByText(/You can read the options\./)).toHaveTextContent('Only procurement managers can approve. You can read the options.');
    expect(approve).toHaveAccessibleDescription('Only procurement managers can approve. You can read the options.');
  });

  it('selects a row via ?case= and by clicking', async () => {
    await loginAs('manager');
    const { router } = open('/approvals');
    await userEvent.click(await screen.findByRole('button', { name: 'RC-000045' }));
    expect(router.state.location.search).toBe('?case=RC-000045');
    expect(await button('Approve')).toBeInTheDocument();
  });

  it('procurement manager approves, then the execution succeeds', async () => {
    await loginAs('manager');
    open();
    await userEvent.click(await button('Approve'));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm approval' }));
    expect(await screen.findByText('Approved. Execution started.')).toBeInTheDocument();
    expect(await screen.findByTestId('execution-status')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('execution-status')).toHaveTextContent('Succeeded'), { timeout: 3000 });
    // the case left the queue
    expect(await screen.findByText('No approvals waiting')).toBeInTheDocument();
    const history = screen.getByRole('table', { name: 'Decision history' });
    expect(within(history).getAllByText('RC-000045').length).toBeGreaterThan(0);
  });

  it('updates the Approvals menu badge after a decision', async () => {
    await loginAs('manager');
    open();
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const link = () => within(nav).getByRole('link', { name: 'Approvals' });
    await waitFor(() => expect(link()).toHaveAccessibleDescription('1 waiting for approval'));
    await userEvent.click(await button('Approve'));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm approval' }));
    await waitFor(() => expect(link()).not.toHaveAccessibleDescription());
  });

  it('blocks reject without a comment, allows it with one', async () => {
    await loginAs('manager');
    open();
    await userEvent.click(await button('Reject'));
    expect(await screen.findByText('A comment is required to reject or request changes.')).toBeInTheDocument();
    expect(screen.getByText('Pending approval')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Comment'), 'Too expensive');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm rejection' }));
    expect(await screen.findByText('Recommendation rejected.')).toBeInTheDocument();
  });

  it('keeps the case queued after one reject and closes it after the last open option', async () => {
    await loginAs('manager');
    open();
    await userEvent.type(await screen.findByLabelText('Comment'), 'Too expensive');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm rejection' }));
    await waitFor(() => expect(screen.queryByRole('radio', { name: /REC-000101/ })).not.toBeInTheDocument());
    expect(screen.getByRole('radio', { name: /REC-000102/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
    expect(screen.getByLabelText('Comment')).toHaveValue('');
    const queue = screen.getByRole('list', { name: 'Pending approvals' });
    await waitFor(() => expect(within(queue).getByText('Inventory transfer')).toBeInTheDocument());

    await submitDecision('REC-000102', { decision: 'REJECT', comments: 'no' });
    await submitDecision('REC-000103', { decision: 'REJECT', comments: 'no' });
    const last = await submitDecision('REC-000105', { decision: 'REJECT', comments: 'no' });
    expect(last.case_status).toBe('REJECTED'); // only the unsupported option is left
  });

  it('drops a rejected option while the request is still in flight, keeping the case pending', async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post('*/api/v1/recommendations/:id/decision', async () => {
        await held;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    await loginAs('manager');
    open();
    await userEvent.type(await screen.findByLabelText('Comment'), 'Too expensive');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm rejection' }));
    // the open dialog hides the page from the accessibility tree
    await waitFor(() => expect(screen.queryByRole('radio', { name: /REC-000101/, hidden: true })).not.toBeInTheDocument());
    expect(screen.getByRole('radio', { name: /REC-000102/, hidden: true })).toBeInTheDocument();
    expect(screen.getByText('Pending approval')).toBeInTheDocument();
    release();
  });

  it('shows data gaps in the option list and in the confirm dialog', async () => {
    await loginAs('manager');
    open();
    const option = await screen.findByRole('radio', { name: /Inventory transfer.*Data gaps: Safety stock policy/ });
    await userEvent.click(option);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('dialog', { name: 'Approve this recommendation?' });
    expect(within(dialog).getByText('Safety stock policy for WH-PUNE-2 unknown')).toBeInTheDocument();
  });

  it('labels the queue row with an open option of the latest round', async () => {
    const [first, second] = riskCaseDetail45.recommendations;
    const recommendations = [
      { ...first, id: 'REC-OLD', round: 1 },
      { ...first, id: 'REC-DONE', round: 2, status: 'REJECTED' as const },
      { ...second, id: 'REC-OPEN', rank: 2, round: 2 },
    ];
    server.use(http.get('*/api/v1/risk-cases/RC-000045', () => HttpResponse.json({ ...riskCaseDetail45, recommendations })));
    await loginAs('manager');
    open('/approvals');
    const queue = await screen.findByRole('list', { name: 'Pending approvals' });
    expect(await within(queue).findByText('Inventory transfer')).toBeInTheDocument();
    expect(within(queue).queryByText('Alternate supplier')).not.toBeInTheDocument();
  });

  it('does not queue a case that is only ready for review', async () => {
    server.use(
      http.get('*/api/v1/risk-cases/RC-000045', () =>
        HttpResponse.json({ ...riskCaseDetail45, status: 'RECOMMENDATION_READY' }),
      ),
    );
    await loginAs('manager');
    open('/approvals');
    expect(await screen.findByText('No approvals waiting')).toBeInTheDocument();
  });

  it('refuses a comment over 2000 characters before any dialog opens', async () => {
    await loginAs('manager');
    open();
    fireEvent.change(await screen.findByLabelText('Comment'), { target: { value: 'x'.repeat(2001) } });
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(screen.getByRole('alert')).toHaveTextContent('at most 2000 characters');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await expect(submitDecision('REC-000101', { decision: 'APPROVE', comments: 'x'.repeat(2001) })).rejects.toMatchObject({ status: 400 });
  });

  describe('confirm dialog', () => {
    it('summarises the decision and does not submit until confirmed', async () => {
      await loginAs('manager');
      open();
      await userEvent.click(await button('Approve'));
      const dialog = await screen.findByRole('dialog', { name: 'Approve this recommendation?' });
      expect(within(dialog).getByText('RC-000045')).toBeInTheDocument();
      expect(within(dialog).getByText(/Alternate supplier/)).toBeInTheDocument();
      expect(within(dialog).getByText('No comment')).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(screen.queryByTestId('execution-status')).not.toBeInTheDocument();
      expect(screen.getByText('Pending approval')).toBeInTheDocument();
    });

    it('requires a comment for request changes before any dialog opens', async () => {
      await loginAs('manager');
      open();
      await userEvent.click(await button('Request changes'));
      expect(await screen.findByText('A comment is required to reject or request changes.')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await userEvent.type(screen.getByLabelText('Comment'), 'Need a cheaper lane');
      await userEvent.click(screen.getByRole('button', { name: 'Request changes' }));
      const dialog = await screen.findByRole('dialog', { name: 'Request changes?' });
      expect(within(dialog).getByText('Need a cheaper lane')).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm request for changes' }));
      expect(await screen.findByText('Changes requested.')).toBeInTheDocument();
    });
  });

  it.each([
    ['viewer', 'viewer'],
    ['ops', 'ops manager'],
  ])('disables the decision buttons for the %s', async (username) => {
    await loginAs(username);
    open();
    const approve = await button('Approve');
    expect(approve).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Request changes' })).toBeDisabled();
    expect(screen.getByText('Only procurement managers can approve')).toBeInTheDocument();
  });

  it('does not allow approving an unsupported option', async () => {
    await loginAs('manager');
    open();
    await userEvent.click(await screen.findByRole('radio', { name: /Split order/ }));
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Request changes' })).toBeDisabled();
    expect(screen.getByText(/cannot be approved/)).toBeInTheDocument();
    expect(screen.queryByText(/You can still reject/)).not.toBeInTheDocument();
    expect(screen.getByText(/are not in the ERP data/)).toBeInTheDocument();
  });

  it.each(['APPROVE', 'REJECT', 'REQUEST_CHANGES'] as const)('the mock rejects %s on an unsupported option with 422', async (decision) => {
    await loginAs('manager');
    await expect(submitDecision('REC-000104', { decision, comments: 'why' })).rejects.toMatchObject({
      status: 422,
      code: 'BUSINESS_RULE',
      details: { reason: 'UNSUPPORTED_OPTION' },
    });
  });

  it.each([
    ['Reject', 'Confirm rejection', 'Recommendation rejected.'],
    ['Request changes', 'Confirm request for changes', 'Changes requested.'],
  ])('blocks only Approve on an option with no estimate: %s goes through', async (action, confirm, done) => {
    await loginAs('manager');
    open();
    await userEvent.click(await screen.findByRole('radio', { name: /REC-000105/ }));
    const approve = screen.getByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    expect(approve).toHaveAccessibleDescription(
      'This option cannot be approved. There is no lead time or cost estimate. The ERP cannot execute a transfer. You can still reject it or request changes.',
    );
    await userEvent.type(screen.getByLabelText('Comment'), 'Need a transfer quote');
    await userEvent.click(screen.getByRole('button', { name: action }));
    await userEvent.click(await screen.findByRole('button', { name: confirm }));
    expect(await screen.findByText(done)).toBeInTheDocument();
  });

  it('preselects an option that can still be decided when none can be approved', async () => {
    const recommendations = riskCaseDetail45.recommendations.filter((r) => r.id === 'REC-000104' || r.id === 'REC-000105');
    server.use(http.get('*/api/v1/risk-cases/RC-000045', () => HttpResponse.json({ ...riskCaseDetail45, recommendations })));
    await loginAs('manager');
    open();
    expect(await screen.findByRole('radio', { name: /REC-000105/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Request changes' })).toBeEnabled();
  });

  it('shows a 409 when the recommendation was already decided elsewhere', async () => {
    await loginAs('manager');
    open();
    const approve = await button('Approve');
    await submitDecision('REC-000101', { decision: 'APPROVE', comments: '' }); // someone else got there first
    await userEvent.click(approve);
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm approval' }));
    // the form unmounts once the refetch shows the case is decided, so the error survives in the toast
    expect(await screen.findByText(/has already been decided/)).toBeInTheDocument();
  });

  it('shows a failed execution, then retries it successfully', async () => {
    await loginAs('manager');
    open();
    await userEvent.click(await screen.findByRole('radio', { name: /REC-000102/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm approval' }));
    await waitFor(() => expect(screen.getByTestId('execution-status')).toHaveTextContent('Failed'), { timeout: 3000 });
    expect(screen.getByRole('alert')).toHaveTextContent(/connection reset/);

    await userEvent.click(screen.getByRole('button', { name: 'Retry execution' }));
    await waitFor(() => expect(screen.getByTestId('execution-status')).toHaveTextContent('Succeeded'), { timeout: 3000 });
    expect(screen.queryByRole('button', { name: 'Retry execution' })).not.toBeInTheDocument();
  });

  it('shows Retry for a manager on a failed retryable execution', async () => {
    await loginAs('manager');
    open('/approvals?case=RC-000042');
    expect(await screen.findByRole('button', { name: 'Retry execution' })).toBeInTheDocument();
  });

  it('hides Retry from the viewer', async () => {
    await loginAs('viewer');
    open('/approvals?case=RC-000042');
    expect(await screen.findByTestId('execution-status')).toHaveTextContent('Failed');
    expect(screen.queryByRole('button', { name: 'Retry execution' })).not.toBeInTheDocument();
  });
});
