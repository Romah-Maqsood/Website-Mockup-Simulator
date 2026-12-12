import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { BrandMark } from './BrandMark';
import { Button } from './Button';
import { Input } from './Input';
import styles from './Gate.module.css';

interface GateProps {
  title: string;
  description: string;
  children?: ReactNode;
}

/** A card in the middle of an otherwise empty page, shown before anything else. */
export function Gate({ title, description, children }: GateProps) {
  return (
    <main className={styles.screen}>
      <div className={styles.card}>
        <BrandMark />
        <div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.description}>{description}</p>
        </div>
        {children}
      </div>
    </main>
  );
}

interface PasswordFormProps {
  label: string;
  action: string;
  /** Tells password managers what kind of password it is. */
  autoComplete: 'current-password' | 'off';
  /** Returns the message to show when the password didn't work. */
  onSubmit: (password: string) => Promise<string | null>;
}

export function PasswordForm({ label, action, autoComplete, onSubmit }: PasswordFormProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputId = useId();
  const errorId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setError(await onSubmit(password));
    setBusy(false);
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <div className={styles.field}>
        <label htmlFor={inputId}>{label}</label>
        <Input
          id={inputId}
          type="password"
          autoComplete={autoComplete}
          autoFocus
          value={password}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p id={errorId} className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" variant="primary" block loading={busy} disabled={password === ''}>
        {action}
      </Button>
    </form>
  );
}
