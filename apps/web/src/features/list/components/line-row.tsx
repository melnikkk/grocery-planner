import type { LineStatus, ListLine } from '@grocery-planner/shared';
import { Ellipsis } from 'lucide-react';
import { useLayoutEffect, useRef, type RefObject } from 'react';
import { Button } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { SaveRetry } from '@/shared/ui/save-retry';
import { useChangeLineStatus } from '../queries';
import { isAtHome } from '../status-changes';
import { LineDetails } from './line-details';
import { TickControl } from './tick-control';

interface LineRowProps {
  menuId: string;
  line: ListLine;
  unsavedStatus: LineStatus | undefined;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  onMore: () => void;
}

export const LineRow = ({
  menuId,
  line,
  unsavedStatus,
  fallbackFocusRef,
  announce,
  onMore,
}: LineRowProps) => {
  const changeStatus = useChangeLineStatus(menuId, line.id);
  const rowRef = useRef<HTMLLIElement>(null);
  const label = line.kind === 'extra' ? `${line.name} (extra)` : line.name;
  // A taken menu line has nothing to offer.
  const hasActions = line.kind === 'extra' || line.status === 'open';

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
            <LineDetails line={line} />
            <Button
              type="button"
              variant="outline"
              aria-label={`Put back ${label}`}
              onClick={() => {
                changeStatus('open');
                announce(`${line.name} is back on the list`);
              }}
            >
              Put back
            </Button>
          </>
        ) : (
          <>
            <TickControl
              line={line}
              onTick={(taken) => {
                changeStatus(taken ? 'taken' : 'open');
              }}
            />
            {hasActions && (
              <DialogTrigger
                variant="ghost"
                size="icon"
                aria-label={`More actions for ${label}`}
                onClick={onMore}
              >
                <Ellipsis aria-hidden className="size-5" />
              </DialogTrigger>
            )}
          </>
        )}
      </div>
      {unsavedStatus !== undefined && (
        <SaveRetry
          label={`Try again to save ${label}`}
          message={`${label} was not saved`}
          onRetry={() => {
            changeStatus(unsavedStatus);
          }}
        />
      )}
    </li>
  );
};
