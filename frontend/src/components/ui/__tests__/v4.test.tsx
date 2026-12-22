import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'vitest-axe';
import { BarList } from '@/components/patterns/BarList';
import { StageRail } from '@/components/patterns/StageRail';
import { StatStrip } from '@/components/patterns/StatStrip';
import { caseStage } from '@/lib/caseStage';
import { Pagination, Segmented, Tabs, TabsContent, TabsList, TabsTrigger } from '..';

const violations = async (node: Element) => (await axe(node, { rules: { 'color-contrast': { enabled: false } } })).violations;

describe('StatStrip', () => {
  it('renders plain metrics as a description list with no interactive elements', async () => {
    const { container } = render(
      <StatStrip
        aria-label="Key metrics"
        items={[
          { label: 'Open cases', value: 3, delta: { label: '+3', tone: 'bad', direction: 'up' }, hint: 'since 17 Nov' },
          { label: 'Suppliers', value: '12' },
        ]}
      />,
    );
    expect(screen.getByRole('group', { name: 'Key metrics' })).toBeInTheDocument();
    expect(container.querySelector('dl')).not.toBeNull();
    expect(screen.getByText('increase', { exact: false })).toHaveClass('sr-only');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });

  it('renders links and filter toggles as a list', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <MemoryRouter>
        <StatStrip
          items={[
            { label: 'High', value: 2, onClick, pressed: true },
            { label: 'Low', value: 1, to: '/risk', testId: 'low' },
          ]}
        />
      </MemoryRouter>,
    );
    const toggle = screen.getByRole('button', { name: /High/ });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(toggle);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('low')).toHaveAttribute('href', '/risk');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(await violations(container)).toEqual([]);
  });

  it('shows skeleton cells while loading', () => {
    render(<StatStrip items={[]} loading={4} />);
    expect(screen.getAllByTestId('stat-skeleton')).toHaveLength(4);
  });
});

describe('case stage', () => {
  it.each([
    ['PENDING_APPROVAL', 3, 'waiting'],
    ['RECOVERED', 5, 'done'],
    ['EXECUTION_FAILED', 4, 'failed'],
    ['REJECTED', 3, 'stopped'],
  ] as const)('%s is stage %i, %s', (status, stage, state) => {
    expect(caseStage(status)).toEqual({ stage, state });
  });

  it('mini rail reads as status plus stage number', async () => {
    const { container } = render(<StageRail status="PENDING_APPROVAL" />);
    const rail = container.querySelector('[data-status="PENDING_APPROVAL"]')!;
    expect(rail).toHaveTextContent('Pending approval, stage 3 of 5');
    expect(rail.querySelector('[aria-hidden="true"]')!.children).toHaveLength(5);
    expect(await violations(container)).toEqual([]);
  });

  it('full rail marks the current step and states what has not started', async () => {
    const { container } = render(<StageRail variant="full" status="PENDING_APPROVAL" times={['2 Dec, 09:14']} />);
    const steps = within(screen.getByRole('list', { name: 'Case progress' })).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[2]).toHaveAttribute('aria-current', 'step');
    expect(steps[2]).toHaveTextContent('Waiting for approval');
    expect(steps[3]).toHaveTextContent('Not started');
    expect(steps[0]).toHaveTextContent('2 Dec, 09:14');
    expect(await violations(container)).toEqual([]);
  });
});

describe('Segmented', () => {
  const items = [
    { value: 'a', label: '7 days' },
    { value: 'b', label: '30 days' },
  ];

  it('is a labelled group of toggle buttons', async () => {
    const onChange = vi.fn();
    const { container } = render(<Segmented aria-label="Range" value="a" onValueChange={onChange} items={items} />);
    expect(screen.getByRole('group', { name: 'Range' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(await violations(container)).toEqual([]);
  });

  it('arrow keys move focus without changing the value', async () => {
    const onChange = vi.fn();
    render(<Segmented aria-label="Range" value="a" onValueChange={onChange} items={items} />);
    screen.getByRole('button', { name: '7 days' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: '30 days' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: '7 days' })).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Tabs', () => {
  it('shows a count and keeps tab semantics', async () => {
    const { container } = render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Sections">
          <TabsTrigger value="a">Impact</TabsTrigger>
          <TabsTrigger value="b" count={3}>
            Recommendations
          </TabsTrigger>
        </TabsList>
        <TabsContent value="a">one</TabsContent>
        <TabsContent value="b">two</TabsContent>
      </Tabs>,
    );
    await userEvent.click(screen.getByRole('tab', { name: /Recommendations 3/ }));
    expect(screen.getByRole('tab', { name: /Recommendations/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('two');
    expect(await violations(container)).toEqual([]);
  });
});

describe('Pagination', () => {
  it('states the range and pages with Previous and Next', async () => {
    const onPage = vi.fn();
    const { container } = render(<Pagination page={1} pageSize={20} total={134} onPageChange={onPage} />);
    expect(screen.getByText('1 to 20 of 134')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPage).toHaveBeenCalledWith(2);
    expect(await violations(container)).toEqual([]);
  });

  it('handles an empty result', () => {
    render(<Pagination page={1} pageSize={20} total={0} onPageChange={() => {}} />);
    expect(screen.getByText('0 results')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});

describe('BarList', () => {
  it('scales bars against the largest value', () => {
    const { container } = render(
      <BarList
        aria-label="Top suppliers"
        items={[
          { id: '1', label: 'Pune', value: 10, display: '10' },
          { id: '2', label: 'Taipei', value: 5, display: '5' },
        ]}
      />,
    );
    expect(screen.getByRole('list', { name: 'Top suppliers' })).toBeInTheDocument();
    const bars = container.querySelectorAll<HTMLElement>('[style]');
    expect([bars[0].style.width, bars[1].style.width]).toEqual(['100%', '50%']);
  });
});
