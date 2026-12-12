import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';
import { IconButton } from './IconButton';
import styles from './Menu.module.css';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onSelect: () => void;
}

interface MenuProps {
  /** Accessible name of the button that opens the menu. */
  label: string;
  icon: ReactNode;
  items: readonly MenuItem[];
  className?: string;
}

const GAP = 4;

/** A button that opens a small list of actions, with full keyboard support. */
export function Menu({ label, icon, items, className }: MenuProps) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const anchor = anchorRef.current;
    if (!open || !list || !anchor) return;

    // Drawn at the end of the page so scrolling containers can't cut it off;
    // opens upwards when there is no room below.
    const button = anchor.getBoundingClientRect();
    const fitsBelow = button.bottom + GAP + list.offsetHeight <= window.innerHeight;
    const maxLeft = window.innerWidth - list.offsetWidth - GAP;
    list.style.left = `${Math.max(GAP, Math.min(button.left, maxLeft))}px`;
    list.style.top = `${fitsBelow ? button.bottom + GAP : button.top - GAP - list.offsetHeight}px`;
    list.querySelector('button')?.focus();

    const close = () => setOpen(false);
    const closeFromOutside = (event: Event) => {
      const target = event.target as Node;
      if (!list.contains(target) && !anchor.contains(target)) close();
    };
    document.addEventListener('pointerdown', closeFromOutside);
    document.addEventListener('scroll', closeFromOutside, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close); // Includes clicks inside the previewed website.
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside);
      document.removeEventListener('scroll', closeFromOutside, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('blur', close);
    };
  }, [open]);

  function closeAndReturnFocus() {
    setOpen(false);
    anchorRef.current?.querySelector('button')?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(listRef.current?.querySelectorAll('button') ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const targets: Record<string, number> = {
      ArrowDown: (index + 1) % buttons.length,
      ArrowUp: (index - 1 + buttons.length) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    };
    const target = targets[event.key];
    if (target !== undefined) {
      event.preventDefault();
      buttons[target]?.focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      closeAndReturnFocus();
    }
  }

  return (
    <span ref={anchorRef} className={className}>
      <IconButton
        label={label}
        icon={icon}
        size="sm"
        showTooltip={false}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      />
      {open &&
        createPortal(
          <div
            ref={listRef}
            className={styles.menu}
            role="menu"
            aria-label={label}
            onKeyDown={handleKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={cx(styles.item, item.danger && styles.danger)}
                onClick={() => {
                  // Focus first, so a dialog opened by the item returns focus here.
                  closeAndReturnFocus();
                  item.onSelect();
                }}
              >
                {item.icon && (
                  <span className={styles.icon} aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
