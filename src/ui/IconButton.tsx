import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import { Tooltip, type TooltipSide } from './Tooltip';
import styles from './IconButton.module.css';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Accessible name, also shown as the tooltip. Required: icon-only buttons need a label. */
  label: string;
  icon: ReactNode;
  variant?: 'ghost' | 'primary';
  size?: 'sm' | 'md';
  tooltipSide?: TooltipSide;
  /** Turns the tooltip off where it would be cut off or cover something. */
  showTooltip?: boolean;
  /** Marks a toggle button as on. */
  pressed?: boolean;
}

export function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'md',
  tooltipSide = 'bottom',
  showTooltip = true,
  pressed,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  const button = (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      className={cx(styles.iconButton, styles[variant], styles[size], className)}
      {...rest}
    >
      <span aria-hidden="true" className={styles.icon}>
        {icon}
      </span>
    </button>
  );
  if (!showTooltip) return button;
  return (
    <Tooltip label={label} side={tooltipSide}>
      {button}
    </Tooltip>
  );
}
