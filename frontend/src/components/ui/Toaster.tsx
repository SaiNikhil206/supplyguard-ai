import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner, toast } from 'sonner';
import { useTheme } from '@/theme/ThemeProvider';

/** Mounted once in Providers. Use `toast.success('Saved')`, `toast.error(...)`, `toast(...)` from the kit. */
export function Toaster() {
  const { theme } = useTheme();
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      closeButton
      icons={{
        success: <CircleCheck aria-hidden="true" className="h-[18px] w-[18px] text-success" />,
        error: <CircleAlert aria-hidden="true" className="h-[18px] w-[18px] text-danger" />,
        warning: <TriangleAlert aria-hidden="true" className="h-[18px] w-[18px] text-warning" />,
        info: <Info aria-hidden="true" className="h-[18px] w-[18px] text-info" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            'group !rounded-lg !border !border-border !bg-popover !text-popover-foreground !shadow-lift font-sans text-sm',
          title: 'font-semibold',
          description: '!text-muted',
          actionButton: '!bg-primary !text-primary-foreground',
          cancelButton: '!bg-surface-2 !text-foreground',
        },
      }}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- re-export of the sonner helper
export { toast };
