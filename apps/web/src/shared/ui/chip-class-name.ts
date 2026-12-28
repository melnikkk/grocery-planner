import { buttonVariants } from './button';
import { cn } from './utils';

export const chipClassName = (chosen: boolean): string =>
  cn(
    buttonVariants({ variant: chosen ? 'selected' : 'outline' }),
    'h-auto min-h-11 max-w-full rounded-full text-center break-words whitespace-normal transition-none',
    chosen && 'font-bold',
  );
