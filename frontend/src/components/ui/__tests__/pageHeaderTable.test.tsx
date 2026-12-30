import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { EmptyState, PageHeader, Table, TBody, TD, TH, THead, TR } from '..';

describe('PageHeader', () => {
  it('renders title, description, meta and actions', () => {
    render(
      <PageHeader
        title="Risk Command Center"
        description="All cases"
        meta={<span>12 cases</span>}
        actions={<button type="button">Export</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Risk Command Center' })).toBeInTheDocument();
    expect(screen.getByText('All cases')).toBeInTheDocument();
    expect(screen.getByTestId('page-header-meta')).toHaveTextContent('12 cases');
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('omits the meta row when no meta is given', () => {
    render(<PageHeader title="Plain" />);
    expect(screen.queryByTestId('page-header-meta')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<PageHeader title="T" description="D" meta="m" />);
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  });
});

function sample(props: React.ComponentProps<typeof Table> = {}) {
  return render(
    <Table aria-label="Demo" {...props}>
      <THead>
        <tr>
          <TH>Name</TH>
          <TH numeric>Amount</TH>
        </tr>
      </THead>
      <TBody>
        <TR>
          <TD truncate>A very long supplier name that must not wrap</TD>
          <TD numeric>1,200</TD>
        </TR>
      </TBody>
    </Table>,
  );
}

describe('Table', () => {
  it('defaults to comfortable density', () => {
    sample();
    expect(screen.getByRole('table')).toHaveAttribute('data-density', 'comfortable');
    expect(screen.getByRole('cell', { name: '1,200' })).toHaveClass('py-3');
  });

  it('compact density tightens cell padding', () => {
    sample({ density: 'compact' });
    expect(screen.getByRole('table')).toHaveAttribute('data-density', 'compact');
    expect(screen.getByRole('cell', { name: '1,200' })).toHaveClass('py-1.5');
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('py-1.5');
  });

  it('stickyHeader pins headers and caps the scroll region', () => {
    const { container } = sample({ stickyHeader: true, maxHeight: '300px' });
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('sticky', 'top-0');
    expect(container.firstElementChild).toHaveStyle({ maxHeight: '300px' });
  });

  it('is sticky by default and keeps focused rows clear of the header', () => {
    const { container } = sample();
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveClass('sticky', 'top-0');
    expect(container.firstElementChild).toHaveClass('overflow-y-auto', 'scroll-pt-10');
  });

  it('draws the focus outline of a scrolling table inside it, where a card cannot clip it', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    sample();
    expect(screen.getByRole('region', { name: 'Demo (scrollable)' })).toHaveClass('focus-visible:[outline-style:solid]', 'focus-visible:outline-2', 'focus-visible:!-outline-offset-2');
    width.mockRestore();
  });

  it('can turn the sticky header off', () => {
    sample({ stickyHeader: false });
    expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveClass('sticky');
  });

  it('numeric cells are right-aligned with tabular figures', () => {
    sample();
    expect(screen.getByRole('cell', { name: '1,200' })).toHaveClass('text-right', 'tabular-nums');
    expect(screen.getByRole('columnheader', { name: 'Amount' })).toHaveClass('text-right');
  });

  it('truncated cells get a title tooltip and a max width', () => {
    sample();
    const cell = screen.getByText('A very long supplier name that must not wrap');
    expect(cell).toHaveClass('truncate');
    expect(cell).toHaveAttribute('title', 'A very long supplier name that must not wrap');
    expect(cell.getAttribute('style')).toContain('max-width: 24rem');
  });

  it('has no axe violations', async () => {
    const { container } = sample({ zebra: true });
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  });
});

describe('EmptyState', () => {
  it('renders primary and secondary actions', () => {
    render(
      <EmptyState
        title="Nothing here"
        description="Try later"
        action={<button type="button">Primary</button>}
        secondaryAction={<button type="button">Secondary</button>}
        compact
      />,
    );
    expect(screen.getByRole('button', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Secondary' })).toBeInTheDocument();
  });
});

describe('Table scroll region', () => {
  it('is keyboard reachable when a capped table only scrolls downwards', () => {
    const tall = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    const view = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
    render(
      <Table stickyHeader maxHeight="32rem" aria-label="Documents">
        <tbody />
      </Table>,
    );
    expect(screen.getByRole('region', { name: 'Documents (scrollable)' })).toHaveAttribute('tabindex', '0');
    tall.mockRestore();
    view.mockRestore();
  });
});

describe('Table scroll region named by a heading', () => {
  it('takes its name from aria-labelledby', () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    render(
      <>
        <h3 id="orders">Affected purchase orders</h3>
        <Table aria-labelledby="orders" stickyHeader={false}>
          <tbody />
        </Table>
      </>,
    );
    expect(screen.getByRole('region', { name: 'Affected purchase orders (scrollable)' })).toHaveAttribute('tabindex', '0');
    wide.mockRestore();
  });
});
