import type { InputHTMLAttributes, Ref } from 'react';
import { cx } from './cx';
import styles from './Input.module.css';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Short text shown inside the field before the value, e.g. "W". */
  adornment?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Input({ adornment, className, disabled, ...rest }: InputProps) {
  return (
    <label className={cx(styles.field, disabled && styles.disabled, className)}>
      {adornment && (
        <span className={styles.adornment} aria-hidden="true">
          {adornment}
        </span>
      )}
      <input className={styles.input} disabled={disabled} {...rest} />
    </label>
  );
}
