import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './Tooltip.module.css';

export type TooltipSide = 'top' | 'bottom' | 'right';

interface TooltipProps {
  label: string;
  side?: TooltipSide;
  children: ReactNode;
}

/**
 * Shows a small label on hover or keyboard focus.
 * The bubble is hidden from screen readers: the wrapped control must carry its
 * own accessible name (IconButton does this automatically).
 */
export function Tooltip({ label, side = 'bottom', children }: TooltipProps) {
  return (
    <span className={styles.wrapper}>
      {children}
      <span className={cx(styles.bubble, styles[side])} aria-hidden="true">
        {label}
      </span>
    </span>
  );
}
