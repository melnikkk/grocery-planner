import type { ProductLine } from '@grocery-planner/shared';
import { useId, useRef, type RefObject } from 'react';
import { useFocusFallback } from '@/shared/hooks/use-focus-fallback';
import { Button } from '@/shared/ui/button';
import { isAtHome, type LineEdit } from '../line-changes';
import { useChangeLine } from '../queries';
import { LineDetails } from './line-details';
import { LineSaveRetry } from './line-save-retry';

interface AtHomeRowProps {
  menuId: string;
  line: ProductLine;
  unsavedEdits: ReadonlyArray<LineEdit> | undefined;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
}

export const AtHomeRow = ({
  menuId,
  line,
  unsavedEdits,
  fallbackFocusRef,
  announce,
}: AtHomeRowProps) => {
  const changeLine = useChangeLine(menuId, line.id);
  const rowRef = useRef<HTMLLIElement>(null);
  const detailsId = useId();
  const atHome = isAtHome(line);

  // The row goes when someone else takes the line or it is removed.
  useFocusFallback(rowRef, fallbackFocusRef);

  return (
    <li ref={rowRef} className="py-1">
      <div className="flex min-h-14 items-center gap-3">
        <LineDetails id={detailsId} line={line} />
        <Button
          type="button"
          variant={atHome ? 'selected' : 'outline'}
          // Without a fade, so that the new state shows at once.
          className="w-24 transition-none"
          aria-label={atHome ? `At home: ${line.name}, undo` : `Have it: ${line.name}`}
          aria-describedby={detailsId}
          onClick={() => {
            changeLine({ status: atHome ? 'open' : 'at_home' });
            announce(
              atHome ? `${line.name} is back on the list` : `${line.name} moved to Already at home`,
            );
          }}
        >
          {atHome ? 'At home' : 'Have it'}
        </Button>
      </div>
      {unsavedEdits !== undefined && (
        <LineSaveRetry label={line.name} edits={unsavedEdits} save={changeLine} />
      )}
    </li>
  );
};
