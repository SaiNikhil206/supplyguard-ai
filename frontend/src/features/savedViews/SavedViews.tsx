import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Input, Select, toast } from '@/components/ui';
import { MAX_NAME, MAX_VIEWS, readViews, sameFilters, setFilters, viewsKey, writeViews, type SavedScreen, type SavedView } from './storage';

interface Props {
  screen: SavedScreen;
  /** The filters on screen now; unset ones may be undefined or ''. */
  filters: Record<string, string | undefined>;
  onApply: (filters: Record<string, string>) => void;
}

/** Save, apply and delete filter presets. Sits in a list's filter row. */
export function SavedViews(props: Props) {
  const { me } = useAuth();
  if (!me) return null;
  const key = viewsKey(me.tenant.id, me.user.id, props.screen);
  // The key remounts the control, so one user never sees another's list.
  return <Views key={key} storageKey={key} {...props} />;
}

function Views({ storageKey, filters, onApply }: Props & { storageKey: string }) {
  const [views, setViews] = useState(() => readViews(storageKey));
  const [chosen, setChosen] = useState('');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const current = setFilters(filters);
  // The dialog has no Radix trigger and the buttons come and go, so focus is put back by hand.
  const root = useRef<HTMLDivElement>(null);
  const deleted = useRef(false);
  const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
  useEffect(() => {
    if (!deleted.current) return;
    deleted.current = false;
    (root.current?.querySelector<HTMLElement>('select') ?? root.current?.querySelector<HTMLElement>('[data-save-view]'))?.focus();
  }, [views]);
  const matches = views.filter((v) => sameFilters(v.filters, current));
  const active = matches.find((v) => v.id === chosen) ?? matches[0];

  const store = (next: SavedView[]) => {
    if (!writeViews(storageKey, next)) {
      toast.error('Your browser did not let us store the view.');
      return false;
    }
    setViews(next);
    return true;
  };

  const apply = (id: string) => {
    const view = views.find((v) => v.id === id);
    if (!view) return;
    setChosen(id);
    onApply(view.filters);
  };

  const close = () => {
    setOpen(false);
    setName('');
    setError('');
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    // The dialog is inside a filter form: the submit must not reach it.
    e.stopPropagation();
    const label = name.trim();
    if (!label) return setError('Give the view a name.');
    if (views.some((v) => v.name.toLowerCase() === label.toLowerCase())) return setError('You already have a view with this name.');
    if (views.length >= MAX_VIEWS) return setError(`You can keep ${MAX_VIEWS} views on this screen. Delete one first.`);
    const view = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name: label, filters: current };
    if (!store([...views, view])) return;
    setChosen(view.id);
    toast.success(`Saved view ${label}`);
    close();
  };

  const remove = (view: SavedView) => {
    if (!store(views.filter((v) => v.id !== view.id))) return;
    deleted.current = true;
    toast.success(`Deleted view ${view.name}`);
  };

  return (
    <div ref={root} className="flex flex-wrap items-center gap-2">
      {views.length > 0 && (
        <Select aria-label="Saved views" className="w-44" value={active?.id ?? ''} onChange={(e) => apply(e.target.value)}>
          <option value="">Saved views</option>
          {views.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
      )}
      {active && (
        <Button type="button" variant="ghost" onClick={() => remove(active)} aria-label={`Delete view ${active.name}`}>
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </Button>
      )}
      {!active && Object.keys(current).length > 0 && (
        <Button type="button" variant="ghost" data-save-view onClick={() => setOpen(true)}>
          <Bookmark aria-hidden="true" className="h-4 w-4" />
          Save view
        </Button>
      )}
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            (find('[data-save-view]') ?? find('select'))?.focus();
          }}
        >
          <form onSubmit={save} noValidate aria-label="Save view" className="space-y-4">
            <DialogHeader>
              <DialogTitle>Save view</DialogTitle>
              <DialogDescription>The current filters are stored in this browser, for you only.</DialogDescription>
            </DialogHeader>
            <Field label="View name" error={error || undefined}>
              <Input value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={close}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
