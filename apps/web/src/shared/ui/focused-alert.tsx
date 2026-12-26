import type { ReactNode } from 'react';
import { focusOnMount } from './focus-on-mount';

// For a failure that leaves the focus nowhere, because the pressed control was disabled.
export const FocusedAlert = ({ children }: { children: ReactNode }) => (
  <p ref={focusOnMount} tabIndex={-1} role="alert" className="break-words">
    {children}
  </p>
);
