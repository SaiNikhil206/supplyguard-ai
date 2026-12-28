import { Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * Sticky bottom bar for settings forms. Always mounted so the submit button stays addressable,
 * but seen only while something changed. Render inside the <form>.
 */
export function SaveBar({
  dirty,
  saving,
  label,
  onDiscard,
  blocked = false,
}: {
  dirty: boolean;
  saving: boolean;
  label: string;
  onDiscard: () => void;
  /** The changes cannot be saved as they are (a field says why). */
  blocked?: boolean;
}) {
  return (
    <div
      data-testid="save-bar"
      data-dirty={dirty}
      className={cn(
        dirty
          ? "sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-lift"
          : "sr-only",
      )}
    >
      <p className="flex items-center gap-2 text-sm font-medium" role="status">
        {dirty && (
          <>
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-warning-fill"
            />
            Unsaved changes
          </>
        )}
      </p>
      <div className="ml-auto flex items-center gap-2">
        {dirty && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onDiscard}
            disabled={saving}
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            Discard
          </Button>
        )}
        <Button type="submit" disabled={!dirty || blocked} loading={saving}>
          {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
          {label}
        </Button>
      </div>
    </div>
  );
}
