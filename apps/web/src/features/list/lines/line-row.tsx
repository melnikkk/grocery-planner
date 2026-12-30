import type { ListLine } from '@grocery-planner/shared';
import { Ellipsis } from 'lucide-react';
import { useId, useRef, type RefObject } from 'react';
import { useFocusFallback } from '@/shared/hooks/use-focus-fallback';
import { Button } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { ErrorMessage } from '@/shared/ui/error-message';
import { isAtHome, isTaken, type LineEdit } from '../line-changes';
import { useChangeLine, useDismissMove } from '../use-line-changes';
import { LineDetails } from './line-details';
import { LineSaveRetry } from './line-save-retry';
import { TickControl } from './tick-control';

interface LineRowProps {
  menuId: string;
  line: ListLine;
  unsavedEdits: ReadonlyArray<LineEdit> | undefined;
  isMoveRefused: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  onMore: () => void;
}

export const LineRow = ({
  menuId,
  line,
  unsavedEdits,
  isMoveRefused,
  fallbackFocusRef,
  announce,
  onMore,
}: LineRowProps) => {
  const changeLine = useChangeLine(menuId, line.id);
  const dismissMove = useDismissMove(menuId, line.id);
  const rowRef = useRef<HTMLLIElement>(null);
  // Two lines of one product have the same name, so their buttons are described by the amount.
  const detailsId = useId();
  // A taken line that only holds what the menu needs has nothing to offer.
  const hasActions = line.kind === 'one_off' || line.extra !== null || !isTaken(line);
  const moreActions = hasActions && (
    <DialogTrigger
      variant="ghost"
      size="icon"
      aria-label={`More actions for ${line.name}`}
      aria-describedby={detailsId}
      onClick={onMore}
    >
      <Ellipsis aria-hidden className="size-5" />
    </DialogTrigger>
  );

  // The row goes when the line moves to another section or is removed.
  useFocusFallback(rowRef, fallbackFocusRef);

  return (
    <li ref={rowRef} className="py-1">
      <div className="flex min-h-14 items-center gap-2">
        {isAtHome(line) ? (
          <>
            <LineDetails id={detailsId} line={line} />
            <Button
              type="button"
              variant="outline"
              aria-label={`Put back ${line.name}`}
              aria-describedby={detailsId}
              onClick={() => {
                changeLine({ status: 'open' });
                announce(`${line.name} is back on the list`);
              }}
            >
              Put back
            </Button>
          </>
        ) : (
          <TickControl
            detailsId={detailsId}
            line={line}
            onTick={(taken) => {
              changeLine({ status: taken ? 'taken' : 'open' });
            }}
          />
        )}
        {moreActions}
      </div>
      {unsavedEdits !== undefined && (
        <LineSaveRetry label={line.name} edits={unsavedEdits} save={changeLine} />
      )}
      {isMoveRefused && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorMessage>{line.name} was not moved, because the store was deleted</ErrorMessage>
          <Button
            type="button"
            variant="outline"
            aria-label={`Dismiss the message about ${line.name}`}
            onClick={dismissMove}
          >
            Dismiss
          </Button>
        </div>
      )}
    </li>
  );
};
