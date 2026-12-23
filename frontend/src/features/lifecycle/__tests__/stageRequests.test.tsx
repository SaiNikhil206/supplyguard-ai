import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { ApiError } from '@/api/client';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { lifecycleAudit, resetLifecycleMock } from '@/mocks/handlers/lifecycle';
import { createStageRequest, decideStageRequest, listLifecycleSuppliers, listStageRequests } from '../api';
import { LifecyclePage } from '../LifecyclePage';
import { documentCheck, failingDocuments, nextStageFor, requestActionLabel } from '../logic';

const routes = [{ path: '/lifecycle', element: <LifecyclePage /> }];
const CLEAN = 'SUP-1016'; // ONBOARDING, all required documents valid
const CLEAN_QUALIFIED = 'SUP-1015'; // QUALIFICATION, all valid
const BAD = 'SUP-1014'; // ONBOARDING, ISO expired + insurance missing

const stageOf = async (id: string) => (await listLifecycleSuppliers()).results.find((s) => s.id === id)?.stage;

describe('stage request logic', () => {
  it('allows only Prospect/Onboarding -> Qualified -> Active', () => {
    expect(nextStageFor('PROSPECT')).toBe('QUALIFICATION');
    expect(nextStageFor('ONBOARDING')).toBe('QUALIFICATION');
    expect(nextStageFor('QUALIFICATION')).toBe('ACTIVE');
    for (const s of ['ACTIVE', 'UNDER_REVIEW', 'OFFBOARDING', 'OFFBOARDED'] as const) expect(nextStageFor(s)).toBeNull();
    expect(requestActionLabel('ONBOARDING')).toBe('Request qualification');
    expect(requestActionLabel('QUALIFICATION')).toBe('Request activation');
    expect(requestActionLabel('ACTIVE')).toBeNull();
  });

  it('treats a missing record as a failing document', () => {
    const items = documentCheck([], 'SUP-X');
    expect(items).toHaveLength(4);
    expect(failingDocuments(items)).toHaveLength(4);
  });
});

describe('stage requests (mock API)', () => {
  beforeEach(() => resetLifecycleMock());

  it('refuses illegal moves, duplicates and non-allowed roles', async () => {
    await loginAs('manager');
    await expect(createStageRequest({ supplier_id: CLEAN, to_stage: 'ACTIVE', reason: 'skip' })).rejects.toMatchObject({ status: 422 });
    await createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'ready' });
    await expect(createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'again' })).rejects.toMatchObject({ status: 409 });
    await loginAs('viewer');
    await expect(createStageRequest({ supplier_id: CLEAN_QUALIFIED, to_stage: 'ACTIVE', reason: 'x' })).rejects.toMatchObject({ status: 403 });
  });

  it('keeps the requester from deciding and a viewer from deciding', async () => {
    await loginAs('manager');
    const sr = await createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'ready' });
    await expect(decideStageRequest({ id: sr.id, decision: 'approve', comment: '' })).rejects.toMatchObject({ status: 409 });
    await loginAs('viewer');
    await expect(decideStageRequest({ id: sr.id, decision: 'approve', comment: '' })).rejects.toMatchObject({ status: 403 });
    expect(await stageOf(CLEAN)).toBe('ONBOARDING');
  });

  it('refuses approval with a reason listing the failing documents and changes nothing', async () => {
    await loginAs('manager');
    const sr = await createStageRequest({ supplier_id: BAD, to_stage: 'QUALIFICATION', reason: 'ready' });
    await loginAs('admin');
    const err = await decideStageRequest({ id: sr.id, decision: 'approve', comment: '' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    const e = err as ApiError;
    expect(e.status).toBe(422);
    const types = (e.details.documents as { type: string }[]).map((d) => d.type);
    expect(types).toEqual(expect.arrayContaining(['ISO_9001', 'INSURANCE']));
    expect(await stageOf(BAD)).toBe('ONBOARDING');
    expect((await listStageRequests({ status: 'PENDING' })).results).toHaveLength(1);
  });

  it('paginates stage requests with the standard envelope', async () => {
    await loginAs('manager');
    await createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'a' });
    await createStageRequest({ supplier_id: CLEAN_QUALIFIED, to_stage: 'ACTIVE', reason: 'b' });
    const p1 = await listStageRequests({ page_size: 1 });
    expect(p1).toMatchObject({ count: 2, previous: null });
    expect(p1.next).toContain('page=2');
    expect(p1.results).toHaveLength(1);
    const p2 = await listStageRequests({ page: 2, page_size: 1 });
    expect(p2.next).toBeNull();
    expect(p2.previous).toContain('page=1');
    await expect(listStageRequests({ page: 3, page_size: 1 })).rejects.toMatchObject({ status: 404 });
    expect((await listStageRequests({ status: 'APPROVED' })).count).toBe(0);
  });

  it('audits the request and the decision', async () => {
    await loginAs('manager');
    const sr = await createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'ready' });
    await loginAs('admin');
    await decideStageRequest({ id: sr.id, decision: 'reject', comment: 'Not yet' });
    expect(lifecycleAudit.map((a) => a.action)).toEqual(['lifecycle.stage.requested', 'lifecycle.stage.rejected']);
    await expect(decideStageRequest({ id: sr.id, decision: 'reject', comment: 'Again' })).rejects.toMatchObject({ status: 409 });
  });
});

describe('Lifecycle stage request UI', () => {
  beforeEach(() => resetLifecycleMock());

  it('requests qualification from the pipeline and shows Pending approval', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/lifecycle', routes });
    const btn = await screen.findByRole('button', { name: 'Request qualification: Pune Coatings Ltd' });
    await userEvent.click(btn);
    const dialog = await screen.findByRole('dialog', { name: 'Request qualification' });
    expect(within(dialog).getAllByTestId('doc-check')).toHaveLength(4);
    const results = await axe(dialog, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    expect(await within(dialog).findByText('Add a note for the approver.')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Note'), 'All documents on file');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const card = screen.getByText('Pune Coatings Ltd').closest('li')!;
    await waitFor(() => expect(card).toHaveFocus());
    expect(await within(card).findByText('Pending approval')).toBeInTheDocument();
    expect(within(card).queryByRole('button')).toBeNull();
  });

  it('warns about failing documents in the dialog and returns focus on cancel', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/lifecycle', routes });
    const btn = await screen.findByRole('button', { name: 'Request qualification: Ho Chi Minh Plastics' });
    await userEvent.click(btn);
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Documents need attention')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(btn).toHaveFocus());
  });

  it('approve moves the supplier to the next stage', async () => {
    await loginAs('manager');
    await createStageRequest({ supplier_id: CLEAN_QUALIFIED, to_stage: 'ACTIVE', reason: 'Audit passed' });
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle?tab=approvals', routes });
    const item = await screen.findByTestId('stage-request');
    expect(within(item).getByText('Berlin Sensorik AG')).toBeInTheDocument();
    expect(within(item).getByText('Requested by Pranav Procurement', { exact: false })).toBeInTheDocument();
    expect(within(item).getByText('Documents valid')).toBeInTheDocument();
    await userEvent.click(within(item).getByRole('button', { name: 'Approve Berlin Sensorik AG' }));
    const dialog = await screen.findByRole('dialog', { name: 'Approve stage change?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm approve' }));
    expect(await screen.findByText('No pending approvals')).toBeInTheDocument();
    expect(await stageOf(CLEAN_QUALIFIED)).toBe('ACTIVE');
  });

  it('shows the failing documents when an approval is refused', async () => {
    await loginAs('manager');
    await createStageRequest({ supplier_id: BAD, to_stage: 'QUALIFICATION', reason: 'ready' });
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle?tab=approvals', routes });
    const item = await screen.findByTestId('stage-request');
    expect(within(item).getByText('2 documents failing')).toBeInTheDocument();
    await userEvent.click(within(item).getByRole('button', { name: 'Approve Ho Chi Minh Plastics' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm approve' }));
    const refused = await within(dialog).findByTestId('refused');
    expect(within(refused).getByText(/ISO 9001: expired/)).toBeInTheDocument();
    expect(within(refused).getByText(/Insurance: missing/)).toBeInTheDocument();
    expect(await stageOf(BAD)).toBe('ONBOARDING');
  });

  it('requires a comment to reject, then rejects', async () => {
    await loginAs('manager');
    await createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'ready' });
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle?tab=approvals', routes });
    await userEvent.click(await screen.findByRole('button', { name: 'Reject Pune Coatings Ltd' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject stage change?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm reject' }));
    expect(await within(dialog).findByText('A comment is required to reject.')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Comment (required)'), 'Wait for audit');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm reject' }));
    expect(await screen.findByText('No pending approvals')).toBeInTheDocument();
    expect(await stageOf(CLEAN)).toBe('ONBOARDING');
  });

  it('disables deciding your own request', async () => {
    await loginAs('manager');
    await createStageRequest({ supplier_id: CLEAN, to_stage: 'QUALIFICATION', reason: 'ready' });
    renderWithProviders({ path: '/lifecycle?tab=approvals', routes });
    expect(await screen.findByRole('button', { name: 'Approve Pune Coatings Ltd' })).toBeDisabled();
  });

  it('is read-only for a viewer: no request buttons, no Approvals tab', async () => {
    await loginAs('viewer');
    renderWithProviders({ path: '/lifecycle?tab=approvals', routes });
    expect(await screen.findByTestId('count-ONBOARDING')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Approvals' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Request (qualification|activation)/ })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Pipeline' })).toHaveAttribute('aria-selected', 'true');
  });

  it('leaves offboarding unchanged: ACTIVE suppliers get no stage request button', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/lifecycle', routes });
    await screen.findByTestId('count-ACTIVE');
    const active = screen.getByRole('region', { name: 'Active stage' });
    expect(within(active).queryByRole('button')).toBeNull();
    const off = screen.getByRole('region', { name: 'Offboarding stage' });
    expect(within(off).queryByRole('button')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Offboarding' }));
    expect(await screen.findByRole('button', { name: 'Start offboarding' })).toBeInTheDocument();
  });
});
