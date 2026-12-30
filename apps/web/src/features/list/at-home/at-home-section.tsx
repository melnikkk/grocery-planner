import type { ListLine } from '@grocery-planner/shared';
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { cn } from '@/shared/ui/utils';

interface AtHomeSectionProps {
  lines: ReadonlyArray<ListLine>;
  hasFailure: boolean;
  children: ReactNode;
}

// Not <details>, because a heading inside <summary> is lost to some screen readers.
export const AtHomeSection = ({ lines, hasFailure, children }: AtHomeSectionProps) => {
  const titleId = useId();
  const rowsId = useId();
  const [open, setOpen] = useState(false);
  // A failed save must not stay folded away.
  if (hasFailure && !open) {
    setOpen(true);
  }

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h2 className="text-lg font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={rowsId}
          className="flex min-h-11 w-full items-center gap-3 text-left"
          onClick={() => {
            setOpen(!open);
          }}
        >
          <span className="min-w-0 flex-1 break-words">
            <span id={titleId}>Already at home</span>
            {!open && (
              <span className="block text-base font-normal text-muted-foreground">
                {lines.map(({ name }) => name).join(', ')}
              </span>
            )}
          </span>
          <ChevronDown aria-hidden className={cn('size-5 shrink-0', open && 'rotate-180')} />
        </button>
      </h2>
      <ul id={rowsId} hidden={!open} className="divide-y border-y">
        {children}
      </ul>
    </section>
  );
};
