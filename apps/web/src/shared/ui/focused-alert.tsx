import type { ReactNode } from 'react';
import { ErrorMessage } from './error-message';
import { focusOnMount } from './focus-on-mount';

// For a failure that leaves the focus nowhere, because the pressed control was disabled.
export const FocusedAlert = ({ children }: { children: ReactNode }) => (
  <ErrorMessage ref={focusOnMount} tabIndex={-1}>
    {children}
  </ErrorMessage>
);
