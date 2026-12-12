import { useEffect } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { cx } from './cx';
import { IconButton } from './IconButton';
import { useToastStore, type ToastMessage } from './toastStore';
import styles from './ToastRegion.module.css';

const ICONS = {
  success: CircleCheck,
  error: CircleAlert,
  info: Info,
} as const;

/** Errors stay longer so there is time to read them. */
const DURATION_MS = { success: 5000, info: 5000, error: 9000 } as const;

/** Renders all active toasts. Mount once, near the root of the app. */
export function ToastRegion() {
  const toasts = useToastStore((state) => state.toasts);
  return (
    <section className={styles.region} aria-label="Notifications">
      {toasts.map((message) => (
        <ToastItem key={message.id} message={message} />
      ))}
    </section>
  );
}

function ToastItem({ message }: { message: ToastMessage }) {
  const dismiss = useToastStore((state) => state.dismiss);
  const Icon = ICONS[message.tone];

  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(message.id), DURATION_MS[message.tone]);
    return () => window.clearTimeout(timer);
  }, [message.id, message.tone, dismiss]);

  return (
    <div
      className={cx(styles.toast, styles[message.tone])}
      role={message.tone === 'error' ? 'alert' : 'status'}
    >
      <Icon className={styles.icon} size={18} aria-hidden="true" />
      <div className={styles.text}>
        <p className={styles.title}>{message.title}</p>
        {message.description && <p className={styles.description}>{message.description}</p>}
      </div>
      <IconButton
        label="Dismiss"
        icon={<X />}
        size="sm"
        tooltipSide="top"
        onClick={() => dismiss(message.id)}
      />
    </div>
  );
}
