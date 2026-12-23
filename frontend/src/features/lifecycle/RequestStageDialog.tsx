import { useState, type FormEvent } from 'react';
import { ApiError } from '@/api/client';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
  toast,
} from '@/components/ui';
import { DocumentCheckList } from './DocumentCheckList';
import { useCreateStageRequest, useDocuments } from './api';
import { documentCheck, failingDocuments, nextStageFor, requestActionLabel, STAGE_LABEL } from './logic';
import type { LifecycleSupplier } from './types';

/** `onRestoreFocus` runs when the dialog has closed; the caller moves focus back (Radix has no trigger to do it). */
export function RequestStageDialog({
  supplier,
  onClose,
  onRestoreFocus,
}: {
  supplier: LifecycleSupplier | null;
  onClose: (sent: boolean) => void;
  onRestoreFocus: () => void;
}) {
  return (
    <Dialog open={!!supplier} onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onRestoreFocus();
        }}
      >{supplier && <Body supplier={supplier} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function Body({ supplier, onClose }: { supplier: LifecycleSupplier; onClose: (sent: boolean) => void }) {
  const docs = useDocuments();
  const create = useCreateStageRequest();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const to = nextStageFor(supplier.stage);
  const items = documentCheck(docs.data ?? [], supplier.id);
  const failing = failingDocuments(items);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!to) return;
    if (!note.trim()) return setError('Add a note for the approver.');
    setError(undefined);
    create.mutate(
      { supplier_id: supplier.id, to_stage: to, reason: note.trim() },
      {
        onSuccess: () => {
          toast.success('Request sent for approval.');
          onClose(true);
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not send the request.'),
      },
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{requestActionLabel(supplier.stage)}</DialogTitle>
        <DialogDescription>
          {supplier.name}: {STAGE_LABEL[supplier.stage]} to {to ? STAGE_LABEL[to] : '-'}. Another Admin or Procurement Manager has to approve before the stage changes.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <p className="mb-1 text-sm font-medium text-foreground">Required documents</p>
          {docs.isPending ? <p className="text-sm text-muted">Checking documents...</p> : <DocumentCheckList items={items} label="Document check" />}
        </div>
        {!docs.isPending && failing.length > 0 && (
          <Alert variant="warning">
            <AlertTitle>Documents need attention</AlertTitle>
            <AlertDescription>
              {failing.length} required document{failing.length === 1 ? ' is' : 's are'} not valid. The approver cannot approve this move until they are fixed.
            </AlertDescription>
          </Alert>
        )}
        <Field label="Note" error={error && !note.trim() ? error : undefined}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error && note.trim() && (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onClose(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending || !to}>
            {create.isPending ? 'Sending...' : 'Send for approval'}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
