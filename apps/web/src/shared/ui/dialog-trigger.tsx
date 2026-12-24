import type { ComponentProps } from 'react';
import { Button } from './button';

// Safari does not focus a clicked button, so focus could not return to it.
export const DialogTrigger = ({ onClick, ...props }: ComponentProps<typeof Button>) => (
  <Button
    type="button"
    onClick={(event) => {
      event.currentTarget.focus();
      onClick?.(event);
    }}
    {...props}
  />
);
