import styles from './Spinner.module.css';

interface SpinnerProps {
  size?: number;
  /** Accessible text; omit when a surrounding element already announces the loading state. */
  label?: string;
}

export function Spinner({ size = 16, label }: SpinnerProps) {
  return (
    <span
      className={styles.spinner}
      style={{ width: size, height: size }}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
