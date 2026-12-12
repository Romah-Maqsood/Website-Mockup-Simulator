import { useId, useState, type FormEvent } from 'react';
import { messageFor } from '../errors';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useAdminStore } from './adminStore';
import styles from './LoginScreen.module.css';

export function LoginScreen() {
  const logIn = useAdminStore((state) => state.logIn);
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputId = useId();
  const errorId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await logIn(passphrase);
    } catch (problem) {
      setError(messageFor(problem, 'Logging in didn’t work. Try again.'));
      setBusy(false);
    }
  }

  return (
    <main className={styles.screen}>
      <form className={styles.card} onSubmit={(event) => void handleSubmit(event)}>
        <BrandMark />
        <div>
          <h1 className={styles.title}>Client links</h1>
          <p className={styles.description}>Enter the admin passphrase to continue.</p>
        </div>
        <div className={styles.field}>
          <label htmlFor={inputId}>Passphrase</label>
          <Input
            id={inputId}
            type="password"
            autoComplete="current-password"
            autoFocus
            value={passphrase}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => setPassphrase(event.target.value)}
          />
          {error && (
            <p id={errorId} className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>
        <Button type="submit" variant="primary" block loading={busy} disabled={passphrase === ''}>
          Log in
        </Button>
        <a className={styles.back} href="/">
          Back to the simulator
        </a>
      </form>
    </main>
  );
}
