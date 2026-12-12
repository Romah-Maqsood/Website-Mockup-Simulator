import { useRef, useState, type KeyboardEvent } from 'react';
import { Input } from '../../ui/Input';
import { toast } from '../../ui/toastStore';
import { clampDimension } from './viewport';

interface DimensionInputProps {
  axis: 'width' | 'height';
  value: number;
  onCommit: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

const LABELS = { width: 'Width', height: 'Height' } as const;

/**
 * A width or height field. Typing does not resize on every keystroke; the
 * value is applied on Enter or when the field loses focus. Escape cancels.
 * Arrow keys step by 1 (Shift: 10).
 *
 * Remount it with `key={value}` so outside changes (presets, rotation) show up.
 */
export function DimensionInput({
  axis,
  value,
  onCommit,
  disabled,
  className,
}: DimensionInputProps) {
  const [draft, setDraft] = useState(String(value));
  /** Set by Escape so the following blur doesn't apply the abandoned edit. */
  const cancelledRef = useRef(false);
  const label = LABELS[axis];

  function commit(text: string) {
    const result = clampDimension(Number(text.trim()), axis);
    if (!result || text.trim() === '') {
      toast.error(`${label} must be a number`, `Enter a value from the allowed range.`);
      setDraft(String(value));
      return;
    }
    if (result.adjusted) {
      toast.info(
        `${label} adjusted to ${result.value} px`,
        `Allowed range is ${result.min}–${result.max} px.`,
      );
    }
    setDraft(String(result.value));
    if (result.value !== value) onCommit(result.value);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      commit(draft);
    } else if (event.key === 'Escape') {
      cancelledRef.current = true;
      setDraft(String(value));
      event.currentTarget.blur();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const step = (event.shiftKey ? 10 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
      const current = Number(draft);
      commit(String((Number.isFinite(current) ? current : value) + step));
    }
  }

  return (
    <Input
      aria-label={`Viewport ${axis}`}
      adornment={axis === 'width' ? 'W' : 'H'}
      className={className}
      inputMode="numeric"
      value={draft}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ''))}
      onBlur={() => {
        if (cancelledRef.current) {
          cancelledRef.current = false;
          return;
        }
        commit(draft);
      }}
      onKeyDown={handleKeyDown}
    />
  );
}
