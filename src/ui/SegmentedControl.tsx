import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './cx';
import { Tooltip, type TooltipSide } from './Tooltip';
import styles from './SegmentedControl.module.css';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Accessible name for the whole group, e.g. "Device type". */
  ariaLabel: string;
  disabled?: boolean;
  /** Show icons only; labels become tooltips and accessible names. */
  iconOnly?: boolean;
  size?: 'sm' | 'md';
  tooltipSide?: TooltipSide;
  /** Hide labels (icons only) when the surrounding CSS container is narrow. */
  compactWhenNarrow?: boolean;
}

/**
 * A row of mutually exclusive options (a radio group).
 * Keyboard: arrow keys move the selection, Home/End jump to the ends.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
  iconOnly = false,
  size = 'md',
  tooltipSide = 'bottom',
  compactWhenNarrow = false,
}: SegmentedControlProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  function select(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    buttonRefs.current[index]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = options.length - 1;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = selectedIndex === last ? 0 : selectedIndex + 1;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = selectedIndex === 0 ? last : selectedIndex - 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(next);
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cx(
        styles.group,
        styles[size],
        disabled && styles.disabled,
        compactWhenNarrow && styles.compactWhenNarrow,
      )}
      onKeyDown={disabled ? undefined : handleKeyDown}
    >
      {options.map((option, index) => {
        const checked = index === selectedIndex;
        const button = (
          <button
            key={option.value}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={iconOnly || compactWhenNarrow ? option.label : undefined}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            className={cx(styles.segment, iconOnly && styles.iconOnly)}
            onClick={() => select(index)}
          >
            {option.icon && (
              <span className={styles.icon} aria-hidden="true">
                {option.icon}
              </span>
            )}
            {!iconOnly && <span className={styles.label}>{option.label}</span>}
          </button>
        );
        return iconOnly ? (
          <Tooltip key={option.value} label={option.label} side={tooltipSide}>
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </div>
  );
}
