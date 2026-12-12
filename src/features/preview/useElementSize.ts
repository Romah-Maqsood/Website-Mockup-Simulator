import { useEffect, useState } from 'react';
import type { Size } from '../devices/viewport';

/**
 * Measures an element's content box and keeps it up to date with a
 * ResizeObserver (window resizes, sidebar collapsing, etc.).
 * Returns a callback ref to attach to the element, and its size.
 */
export function useElementSize<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });

  useEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return;
    // The observer reports the initial size as soon as observing starts.
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, size] as const;
}
