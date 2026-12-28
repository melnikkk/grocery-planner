import type { ComponentProps } from 'react';
import { cn } from './utils';

export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
  <textarea
    className={cn(
      'min-h-24 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 aria-invalid:border-destructive',
      className,
    )}
    {...props}
  />
);
