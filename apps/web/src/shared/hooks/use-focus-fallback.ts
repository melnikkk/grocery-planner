import { useLayoutEffect, type RefObject } from 'react';

// Reads the ref only when focus is moved: a parent's ref is not yet set when its child's
// effect first runs.
const focusCurrent = (ref: RefObject<HTMLElement | null>): void => {
  ref.current?.focus({ preventScroll: true });
};

// A focused control leaves with its container, when that is removed from the page.
export const useFocusFallback = (
  containerRef: RefObject<HTMLElement | null>,
  fallbackRef: RefObject<HTMLElement | null>,
): void => {
  useLayoutEffect(() => {
    const container = containerRef.current;
    return () => {
      if (container?.contains(document.activeElement)) {
        focusCurrent(fallbackRef);
      }
    };
  }, [containerRef, fallbackRef]);
};
