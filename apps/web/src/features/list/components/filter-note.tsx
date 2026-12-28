import { cn } from '@/shared/ui/utils';
import type { ListNote } from '../group-lines';

// Always mounted, so that screen readers hear what appears in it, and not what it opens with.
export const FilterNote = ({ note }: { note: ListNote | null }) => (
  <div
    aria-live="polite"
    className={cn(
      // Cancels the gap of the list, without hiding the live region.
      note === null && '-mt-3',
      note?.finished === false && 'text-muted-foreground',
      note?.finished &&
        'rounded-md border bg-accent px-4 py-3 font-medium break-words text-accent-foreground',
    )}
  >
    {note?.sentences.map((sentence) => (
      <p key={sentence}>{sentence}</p>
    ))}
  </div>
);
