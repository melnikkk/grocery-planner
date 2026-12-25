import type { ReactNode } from 'react';

interface FloatingActionProps {
  children: ReactNode;
}

// Stays above the tabs, and takes its own height at the end of the page, so that the last row
// can be scrolled clear of it. Taps beside the button reach what is under it.
export const FloatingAction = ({ children }: FloatingActionProps) => (
  <div data-floating-action className="h-(--floating-action-height)">
    <div className="pointer-events-none fixed inset-x-0 bottom-(--tab-bar-height)">
      <div className="mx-auto flex h-(--floating-action-height) max-w-xl items-center justify-end px-6 *:pointer-events-auto">
        {children}
      </div>
    </div>
  </div>
);
