import type { ComponentProps } from 'react';
import { cn } from './utils';

export const Select = ({ className, ...props }: ComponentProps<'select'>) => (
  <select
    className={cn(
      'h-11 w-full min-w-0 rounded-md border border-muted-foreground bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground aria-invalid:border-destructive',
      className,
    )}
    {...props}
  />
);
