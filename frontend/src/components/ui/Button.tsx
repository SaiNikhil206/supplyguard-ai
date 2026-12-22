import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Spinner } from './Spinner';

export const DISABLED_SOLID =
  '[&:disabled:not([aria-busy])]:border-transparent [&:disabled:not([aria-busy])]:bg-surface-3 ' +
  '[&:disabled:not([aria-busy])]:text-muted [&:disabled:not([aria-busy])]:shadow-none';
const SECONDARY = cn('border border-border-strong bg-card text-foreground shadow-soft hover:bg-surface-2', DISABLED_SOLID);

// eslint-disable-next-line react-refresh/only-export-components -- cva helper shared with link-styled buttons
export const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition active:scale-[0.98] ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ' +
    'disabled:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: cn('bg-primary text-primary-foreground shadow-button hover:bg-primary-hover active:bg-primary-active', DISABLED_SOLID),
        secondary: SECONDARY,
        outline: SECONDARY,
        ghost: 'bg-transparent text-muted hover:bg-surface-2 hover:text-foreground disabled:opacity-50',
        danger: cn('bg-danger-fill text-on-danger shadow-button hover:bg-danger-fill/90', DISABLED_SOLID),
        'danger-outline': cn('border border-danger-line bg-card text-danger shadow-soft hover:bg-danger-soft', DISABLED_SOLID),
        link: 'h-auto p-0 text-primary underline-offset-4 hover:underline disabled:opacity-50',
      },
      size: {
        sm: 'h-8 gap-1.5 px-3 text-13 coarse:h-11',
        md: 'h-9 gap-2 px-3.5 coarse:h-11',
        lg: 'h-10 gap-2 px-5 coarse:h-11',
        icon: 'h-9 w-9 coarse:h-11 coarse:w-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Render the child element (e.g. a router Link) with button styles. */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, loading = false, asChild = false, disabled, type = 'button', className, children, ...rest },
  ref,
) {
  if (asChild) {
    return (
      <Slot ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...rest}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...rest}
    >
      {loading && <Spinner size="sm" label="Loading" />}
      {children}
    </button>
  );
});
