import { useState } from 'react';
import { messageFor } from '../errors';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toastStore';

interface ConfirmDialogProps<T> {
  /** What it's about, or null while the dialog is closed. */
  target: T | null;
  title: string;
  /** Label of the button that goes ahead. */
  action: string;
  success: string;
  failure: string;
  onConfirm: (target: T) => Promise<void>;
  onClose: () => void;
  /** Explains the consequences. */
  children: (target: T) => string;
}

/** Asks before something that can't be undone. */
export function ConfirmDialog<T>(props: ConfirmDialogProps<T>) {
  const { target, title, action, success, failure, onConfirm, onClose, children } = props;
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (target === null) return;
    setBusy(true);
    try {
      await onConfirm(target);
      toast.success(success);
      onClose();
    } catch (error) {
      toast.error(failure, messageFor(error, 'Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={target !== null}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={() => void confirm()}>
            {action}
          </Button>
        </>
      }
    >
      {target !== null && <p>{children(target)}</p>}
    </Dialog>
  );
}
