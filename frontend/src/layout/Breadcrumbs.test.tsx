import { act, render, renderHook, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Breadcrumbs } from './Breadcrumbs';
import { useCrumbLabel, useCrumbLabelValue } from './crumbLabel';

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Breadcrumbs />
    </MemoryRouter>,
  );
const trail = () => screen.getByRole('navigation', { name: 'Location' });

describe('useCrumbLabel', () => {
  it('names the last crumb and clears on unmount', () => {
    const reader = renderHook(() => useCrumbLabelValue());
    const page = renderHook(({ label }) => useCrumbLabel(label), { initialProps: { label: undefined as string | undefined } });
    expect(reader.result.current).toBeUndefined();
    page.rerender({ label: 'Pune Forge & Motors' });
    expect(reader.result.current).toBe('Pune Forge & Motors');
    act(() => page.unmount());
    expect(reader.result.current).toBeUndefined();
  });

  it('does not clear a label another page has set since', () => {
    const reader = renderHook(() => useCrumbLabelValue());
    const first = renderHook(() => useCrumbLabel('First'));
    const second = renderHook(() => useCrumbLabel('Second'));
    act(() => first.unmount());
    expect(reader.result.current).toBe('Second');
    act(() => second.unmount());
  });
});

describe('Breadcrumbs', () => {
  it('shows the id from the URL until the page names the record', () => {
    at('/risk/RC-000045');
    expect(within(trail()).getByText('RC-000045')).toHaveAttribute('aria-current', 'page');
    expect(within(trail()).queryByText('Details')).not.toBeInTheDocument();
    const page = renderHook(() => useCrumbLabel('Line 2 fire'));
    expect(within(trail()).getByText('Line 2 fire')).toBeInTheDocument();
    act(() => page.unmount());
    expect(within(trail()).getByText('RC-000045')).toBeInTheDocument();
  });

  it('gives nested pages a back link to the parent section, and only that on phones', () => {
    at('/suppliers/SUP-1008');
    const back = within(trail()).getByRole('link', { name: 'Suppliers' });
    expect(back).toHaveAttribute('href', '/suppliers');
    expect(back.querySelector('svg')).toHaveClass('md:hidden');
    expect(back.closest('li')).not.toHaveClass('hidden');
    expect(within(trail()).getByText('SUP-1008').closest('li')).toHaveClass('hidden', 'md:block');
  });

  it('keeps only the current section on phones for a top-level page', () => {
    at('/approvals');
    expect(within(trail()).getByText('Approvals').closest('li')).not.toHaveClass('hidden');
    expect(within(trail()).getByRole('link', { name: 'Workspace' }).closest('li')).toHaveClass('hidden', 'md:block');
  });
});
