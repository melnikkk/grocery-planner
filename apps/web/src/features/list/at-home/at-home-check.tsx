import { useRef } from 'react';
import { Link, type To } from 'react-router';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { buttonVariants } from '@/shared/ui/button';
import { linesToCheck, openCount } from '../line-changes';
import { useListWithChanges } from '../use-line-changes';
import { AtHomeRow } from './at-home-row';

interface AtHomeCheckProps {
  menuId: string;
  listPath: To;
}

export const AtHomeCheck = ({ menuId, listPath }: AtHomeCheckProps) => {
  const { lines: shown, unsaved } = useListWithChanges(menuId);
  const containerRef = useRef<HTMLDivElement>(null);
  const { announce, liveRegion } = useAnnouncer();
  const lines = linesToCheck(shown);
  const open = openCount(shown);

  return (
    <div ref={containerRef} tabIndex={-1} className="flex grow flex-col gap-4">
      {lines.length === 0 ? (
        <p className="text-muted-foreground">There is nothing to check.</p>
      ) : (
        <>
          <p>Tap what you don’t need to buy.</p>
          <ul className="divide-y border-y">
            {lines.map((line) => (
              <AtHomeRow
                key={line.id}
                menuId={menuId}
                line={line}
                unsavedEdits={unsaved.get(line.id)}
                fallbackFocusRef={containerRef}
                announce={announce}
              />
            ))}
          </ul>
        </>
      )}
      {liveRegion}
      <div className="sticky bottom-(--tab-bar-height) -mx-6 mt-auto border-t bg-card px-6 py-3">
        <Link to={listPath} className={buttonVariants({ className: 'w-full' })}>
          Done, {open === 0 ? 'nothing' : open} left to buy
        </Link>
      </div>
    </div>
  );
};
