import { useLayoutEffect, useRef } from 'react';
import { FilterChip } from '@/shared/ui/filter-chip';
import type { Chip } from '../group-lines';

interface GroupFilterProps {
  chips: ReadonlyArray<Chip>;
  chosen: string | null;
}

export const GroupFilter = ({ chips, chosen }: GroupFilterProps) => {
  const rowRef = useRef<HTMLUListElement>(null);

  const chosenIndex = chips.findIndex(({ key }) => key === chosen);

  // Scrolls the row alone: scrollIntoView could also scroll the page.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const chip = row?.children[chosenIndex];
    if (row && chip) {
      const { left, width } = row.getBoundingClientRect();
      const box = chip.getBoundingClientRect();
      row.scrollLeft += box.left + box.width / 2 - (left + width / 2);
    }
  }, [chosenIndex]);

  return (
    <>
      {/* Keeps the lines from showing behind the phone’s status bar. It takes no room. */}
      <div
        aria-hidden
        className="sticky top-0 z-10 -mx-6 mb-[calc(-0.75rem-env(safe-area-inset-top))] h-[env(safe-area-inset-top)] bg-background"
      />
      <nav
        aria-label="Show"
        className="sticky top-[env(safe-area-inset-top)] z-10 -mx-6 -my-2 bg-background"
      >
        <ul ref={rowRef} className="flex gap-2 overflow-x-auto px-6 py-2 *:shrink-0">
          {chips.map(({ key, title, open }) => (
            <FilterChip
              key={key ?? 'all'}
              label={
                <span className="relative">
                  <span aria-hidden>
                    {title} {open}
                  </span>
                  <span className="sr-only">
                    {title}, {open} left
                  </span>
                </span>
              }
              search={key === null ? '' : `?group=${encodeURIComponent(key)}`}
              chosen={chosen === key}
            />
          ))}
        </ul>
      </nav>
    </>
  );
};
