import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from './utils';

// Drawn here, because the outline of an empty native checkbox cannot be coloured. The tick inherits
// its color, because browsers with forced colors leave a color that is set on an SVG as it is.
export const Checkbox = ({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) => (
  <span
    className={cn(
      'grid size-5 shrink-0 text-primary-foreground *:col-start-1 *:row-start-1',
      className,
    )}
  >
    <input
      type="checkbox"
      className="peer cursor-[inherit] appearance-none rounded-sm border border-input bg-card checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
      {...props}
    />
    <Check
      aria-hidden
      className="pointer-events-none hidden size-4 place-self-center stroke-3 peer-checked:block"
    />
  </span>
);
