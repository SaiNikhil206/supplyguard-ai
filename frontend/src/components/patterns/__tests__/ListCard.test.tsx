import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ListCard, RowLink } from '../ListCard';

function Demo({ total }: { total: number }) {
  const [text, setText] = useState('pune');
  return (
    <ListCard
      filtersLabel="Demo filters"
      filters={<input aria-label="Search" value={text} onChange={(e) => setText(e.target.value)} />}
      onClearFilters={text ? () => setText('') : undefined}
      hint="More rows appear here."
      pagination={{ page: 1, pageSize: 10, total, onPageChange: () => {} }}
    >
      <p>rows</p>
    </ListCard>
  );
}

describe('ListCard', () => {
  it('clears the filters and puts focus on the first control', async () => {
    render(<Demo total={1} />);
    expect(screen.getByRole('search', { name: 'Demo filters' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByLabelText('Search')).toHaveValue('');
    expect(screen.getByLabelText('Search')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it.each([
    [0, false],
    [3, true],
    [4, false],
  ])('shows the quiet line for %i rows: %s', (total, shown) => {
    render(<Demo total={total} />);
    expect(screen.queryByText('More rows appear here.') !== null).toBe(shown);
  });

  it('marks old rows as busy and needs no filter row', () => {
    render(
      <ListCard stale>
        <p>rows</p>
      </ListCard>,
    );
    expect(screen.getByText('rows').parentElement).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('RowLink covers its row', () => {
    render(
      <MemoryRouter>
        <RowLink to="/x" className="font-medium">
          Open
        </RowLink>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Open' })).toHaveClass('after:absolute', 'font-medium');
  });
});
