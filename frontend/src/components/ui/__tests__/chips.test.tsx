import { render, screen } from '@testing-library/react';
import { Check } from 'lucide-react';
import { Badge, EvidenceTag, SeverityBadge, StatusBadge, type BadgeTone } from '..';

describe('Badge variants', () => {
  it.each<[BadgeTone, string]>([
    ['neutral', 'bg-slate-100'],
    ['primary', 'bg-violet-50'],
    ['success', 'bg-emerald-50'],
    ['warning', 'bg-amber-50'],
    ['danger', 'bg-rose-50'],
    ['info', 'bg-sky-50'],
  ])('tone %s renders tint + ring + dark variant', (tone, bg) => {
    render(<Badge tone={tone}>chip</Badge>);
    const el = screen.getByText('chip');
    expect(el).toHaveClass(bg, 'rounded-full', 'ring-1', 'ring-inset');
    expect(el.className).toMatch(/dark:bg-/);
  });

  it('defaults to neutral md', () => {
    render(<Badge>x</Badge>);
    expect(screen.getByText('x')).toHaveClass('bg-slate-100', 'h-6');
  });

  it('sm size is shorter than md', () => {
    render(
      <>
        <Badge size="sm">small</Badge>
        <Badge size="md">medium</Badge>
      </>,
    );
    expect(screen.getByText('small')).toHaveClass('h-5');
    expect(screen.getByText('medium')).toHaveClass('h-6');
  });

  it('icon-only chip keeps an accessible name', () => {
    render(
      <Badge tone="success" aria-label="Verified">
        <Check aria-hidden="true" />
      </Badge>,
    );
    expect(screen.getByLabelText('Verified')).toBeInTheDocument();
  });
});

describe('SeverityBadge', () => {
  it.each(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const)('%s has icon, label and size', (sev) => {
    const { container } = render(<SeverityBadge severity={sev} size="sm" />);
    const el = container.querySelector(`[data-severity="${sev}"]`);
    expect(el).toHaveClass('rounded-full', 'h-5');
    expect(el?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('StatusBadge', () => {
  it('keeps data-status and forwards size', () => {
    render(<StatusBadge status="PENDING_APPROVAL" size="sm" />);
    const el = screen.getByText('Pending approval');
    expect(el).toHaveAttribute('data-status', 'PENDING_APPROVAL');
    expect(el).toHaveClass('bg-amber-50', 'h-5');
  });
  it('spinner only animates when motion is allowed', () => {
    const { container } = render(<StatusBadge status="EXECUTING" />);
    expect(container.querySelector('svg')).toHaveClass('motion-safe:animate-spin');
  });
});

describe('EvidenceTag', () => {
  it.each([
    ['FACT', 'border-solid'],
    ['ESTIMATE', 'border-dashed'],
    ['ASSUMPTION', 'border-dotted'],
    ['MISSING_DATA', 'border-double'],
  ] as const)('%s uses distinct border style', (kind, border) => {
    const { container } = render(<EvidenceTag kind={kind} />);
    expect(container.querySelector(`[data-evidence="${kind}"]`)).toHaveClass(border, 'rounded-full');
  });
});
