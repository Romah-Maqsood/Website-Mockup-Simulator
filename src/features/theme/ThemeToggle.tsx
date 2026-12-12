import { Moon, Sun, SunMoon } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import { SegmentedControl, type SegmentOption } from '../../ui/SegmentedControl';
import type { TooltipSide } from '../../ui/Tooltip';
import { useThemeStore, type ThemePreference } from './themeStore';

const OPTIONS: ReadonlyArray<SegmentOption<ThemePreference>> = [
  { value: 'light', label: 'Light theme', icon: <Sun /> },
  { value: 'dark', label: 'Dark theme', icon: <Moon /> },
  { value: 'system', label: 'Match system theme', icon: <SunMoon /> },
];

interface ThemeToggleProps {
  /** "segmented" shows all three choices; "button" cycles through them (for tight spaces). */
  variant?: 'segmented' | 'button';
  tooltipSide?: TooltipSide;
}

export function ThemeToggle({ variant = 'segmented', tooltipSide = 'top' }: ThemeToggleProps) {
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);

  if (variant === 'button') {
    const index = Math.max(
      0,
      OPTIONS.findIndex((option) => option.value === preference),
    );
    const current = OPTIONS[index] ?? OPTIONS[0]!;
    const next = OPTIONS[(index + 1) % OPTIONS.length] ?? OPTIONS[0]!;
    return (
      <IconButton
        label={`${current.label} (switch to ${next.label.toLowerCase()})`}
        icon={current.icon}
        tooltipSide={tooltipSide}
        onClick={() => setPreference(next.value)}
      />
    );
  }

  return (
    <SegmentedControl
      ariaLabel="Theme"
      options={OPTIONS}
      value={preference}
      onChange={setPreference}
      iconOnly
      size="sm"
      tooltipSide={tooltipSide}
    />
  );
}
