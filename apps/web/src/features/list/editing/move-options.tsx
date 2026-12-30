import { groupKeyOf, type ListLine, type Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button } from '@/shared/ui/button';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { groupTitle } from '../group-targets';
import { moveTargets } from './move-targets';
import { useChangeLine } from '../use-line-changes';
import type { LineDialogProps } from './line-dialog-props';
import { StoresContent } from './stores-content';

interface MoveOptionsProps extends LineDialogProps {
  line: ListLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
}

export const MoveOptions = ({
  menuId,
  line,
  stores,
  announce,
  onClose,
  onMoved,
}: MoveOptionsProps) => {
  const changeLine = useChangeLine(menuId, line.id);

  return (
    <StoresContent stores={stores} onCancel={onClose}>
      {(loaded) => (
        <SheetActions busy={false} onCancel={onClose}>
          {moveTargets(line, loaded).map(({ group, label }) => (
            <Button
              key={groupKeyOf(group)}
              type="button"
              variant="outline"
              className="h-auto min-h-11 break-words whitespace-normal"
              onClick={() => {
                changeLine({ group });
                onMoved(line.id);
                announce(`${line.name} moved to ${groupTitle(group)}`);
                onClose();
              }}
            >
              <span className="min-w-0 break-words">{label}</span>
            </Button>
          ))}
        </SheetActions>
      )}
    </StoresContent>
  );
};
