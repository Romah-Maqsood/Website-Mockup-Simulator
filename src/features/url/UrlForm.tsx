import { useId, useState, type FormEvent } from 'react';
import { Globe } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { normalizeUrl } from './normalizeUrl';
import styles from './UrlForm.module.css';

interface UrlFormProps {
  onSubmit: (url: string, name: string) => void;
}

/** Preview a live website by address. Not every site allows being embedded. */
export function UrlForm({ onSubmit }: UrlFormProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const hintId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = normalizeUrl(value, window.location.origin);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setError(null);
    setValue('');
    onSubmit(result.url, result.name);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.row}>
        <Input
          aria-label="Website address"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hintId}
          className={styles.input}
          placeholder="example.com or http://localhost:3000"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
          autoComplete="url"
          spellCheck={false}
        />
        <Button type="submit" icon={<Globe />}>
          Preview
        </Button>
      </div>
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        <p id={hintId} className={styles.hint}>
          Some websites don’t allow being shown inside other pages.
        </p>
      )}
    </form>
  );
}
