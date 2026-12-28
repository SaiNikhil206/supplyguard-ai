import { render, screen } from '@testing-library/react';
import { Check } from 'lucide-react';
import { Badge, EvidenceTag, SeverityBadge, StatusBadge, type BadgeTone } from '..';

describe('Badge variants', () => {
  it.each<[BadgeTone, string[]]>([
    ['neutral', ['bg-surface-2', 'border-border', 'text-muted']],
    ['primary', ['bg-accent', 'text-accent-foreground']],
    ['success', ['bg-success-soft', 'border-success-line', 'text-success']],
    ['warning', ['bg-warning-soft', 'border-warning-line', 'text-warning']],
    ['danger', ['bg-danger-soft', 'border-danger-line', 'text-danger']],
    ['info', ['bg-info-soft', 'border-info-line', 'text-info']],
  ])('tone %s renders tint + border from the tokens', (tone, classes) => {
    render(<Badge tone={tone}>chip</Badge>);
    expect(screen.getByText('chip')).toHaveClass(...classes, 'rounded-full', 'border', 'text-xs');
  });

  it('defaults to neutral md', () => {
    render(<Badge>x</Badge>);
    expect(screen.getByText('x')).toHaveClass('bg-surface-2', 'h-6');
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
    expect(el).toHaveClass('bg-warning-soft', 'h-5');
  });
  it('spinner only animates when motion is allowed', () => {
    const { container } = render(<StatusBadge status="EXECUTING" />);
    expect(container.querySelector('svg')).toHaveClass('motion-safe:animate-spin');
  });
});

describe('EvidenceTag', () => {
  it('iconOnly keeps the kind as a screen-reader label', () => {
    const { container } = render(<EvidenceTag kind="ASSUMPTION" iconOnly />);
    expect(container.querySelector('[data-evidence="ASSUMPTION"] .sr-only')).toHaveTextContent(/assumption/i);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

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
