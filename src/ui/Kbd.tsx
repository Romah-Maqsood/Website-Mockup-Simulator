import type { ReactNode } from 'react';
import styles from './Kbd.module.css';

/** Displays a keyboard key, e.g. <Kbd>R</Kbd>. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className={styles.kbd}>{children}</kbd>;
}
