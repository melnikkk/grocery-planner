import { useLayoutEffect, type RefObject } from 'react';

// A focused control leaves with its container, when that is removed from the page.
export const useFocusFallback = (
  containerRef: RefObject<HTMLElement | null>,
  fallbackRef: RefObject<HTMLElement | null>,
): void => {
  useLayoutEffect(() => {
    const container = containerRef.current;
    const fallback = fallbackRef.current;
    return () => {
      if (container?.contains(document.activeElement)) {
        fallback?.focus({ preventScroll: true });
      }
    };
  }, [containerRef, fallbackRef]);
};
