import { useId } from 'react';
import { Copy } from 'lucide-react';
import type { ShareLink } from '../../shared/shareLinks';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Input } from '../ui/Input';
import { copyText } from './copyText';
import { addressOf, formatDate } from './linkText';
import styles from './LinkReadyDialog.module.css';

export interface ReadyLink {
  link: ShareLink;
  /** Only known right after creating the link: the server keeps no readable copy. */
  password: string | null;
}

interface LinkReadyDialogProps {
  ready: ReadyLink | null;
  onClose: () => void;
}

export function LinkReadyDialog({ ready, onClose }: LinkReadyDialogProps) {
  return (
    <Dialog
      open={ready !== null}
      onClose={onClose}
      title="Your link is ready"
      description={
        ready ? `“${ready.link.name}” works until ${formatDate(ready.link.expiresAt)}.` : undefined
      }
      footer={<Button onClick={onClose}>Done</Button>}
    >
      {ready && (
        <div className={styles.fields}>
          <CopyField label="Link" value={addressOf(ready.link.token)} primary />
          {ready.password !== null && (
            <>
              <CopyField label="Password" value={ready.password} />
              <p className={styles.note}>
                Copy the password now. It can’t be shown again after you close this.
              </p>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}

interface CopyFieldProps {
  label: string;
  value: string;
  primary?: boolean;
}

function CopyField({ label, value, primary = false }: CopyFieldProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.row}>
        <Input
          id={id}
          className={styles.input}
          readOnly
          value={value}
          onFocus={(event) => event.target.select()}
        />
        <Button
          variant={primary ? 'primary' : 'secondary'}
          icon={<Copy />}
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => void copyText(value, label)}
        >
          Copy
        </Button>
      </div>
    </div>
  );
}
