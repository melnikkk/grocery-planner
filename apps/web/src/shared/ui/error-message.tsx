import type { ComponentProps } from 'react';
import { cn } from './utils';

export const ErrorMessage = ({ className, ...props }: ComponentProps<'p'>) => (
  <p role="alert" className={cn('min-w-0 break-words text-destructive', className)} {...props} />
);
