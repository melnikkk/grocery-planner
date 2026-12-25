import type { ListLine } from '@grocery-planner/shared';
import { Ellipsis } from 'lucide-react';
import { useId, useLayoutEffect, useRef, type RefObject } from 'react';
import { Button } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { SaveRetry } from '@/shared/ui/save-retry';
import { isAtHome, isTaken, type LineEdit } from '../line-changes';
import { useChangeLine, useDismissMove } from '../queries';
import { LineDetails } from './line-details';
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
  const label = line.kind === 'extra' ? `${line.name} (extra)` : line.name;
  // A taken menu line has nothing to offer.
  const hasActions = line.kind === 'extra' || !isTaken(line);
  const moreActions = hasActions && (
    <DialogTrigger
      variant="ghost"
      size="icon"
      aria-label={`More actions for ${label}`}
      aria-describedby={detailsId}
      onClick={onMore}
    >
      <Ellipsis aria-hidden className="size-5" />
    </DialogTrigger>
  );

  // A focused button leaves with its row, when the line moves to another section or goes.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const fallback = fallbackFocusRef.current;
    return () => {
      if (row?.contains(document.activeElement)) {
        fallback?.focus({ preventScroll: true });
      }
    };
  }, [fallbackFocusRef]);

  return (
    <li ref={rowRef} className="py-1">
      <div className="flex min-h-14 items-center gap-2">
        {isAtHome(line) ? (
          <>
            <LineDetails id={detailsId} line={line} />
            <Button
              type="button"
              variant="outline"
              aria-label={`Put back ${label}`}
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
        <SaveRetry
          label={`Try again to save ${label}`}
          message={`${label} was not saved`}
          onRetry={() => {
            unsavedEdits.forEach(changeLine);
          }}
        />
      )}
      {isMoveRefused && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="min-w-0 break-words">
            {label} was not moved, because the store was deleted
          </p>
          <Button
            type="button"
            variant="outline"
            aria-label={`Dismiss the message about ${label}`}
            onClick={dismissMove}
          >
            Dismiss
          </Button>
        </div>
      )}
    </li>
  );
};
