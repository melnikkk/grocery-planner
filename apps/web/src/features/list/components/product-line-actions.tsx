import type { ProductLine } from '@grocery-planner/shared';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { isTaken } from '../line-changes';
import { saveFailureMessages } from '../save-failure-messages';
import { MoveButton } from './move-button';

interface ProductLineActionsProps {
  line: ProductLine;
  busy: boolean;
  failure: Error | null;
  onAtHome: () => void;
  onChangeMenuAmount: () => void;
  onChangeExtraAmount: () => void;
  onRemoveExtra: () => void;
  onMove: () => void;
  onClose: () => void;
}

export const ProductLineActions = ({
  line,
  busy,
  failure,
  onAtHome,
  onChangeMenuAmount,
  onChangeExtraAmount,
  onRemoveExtra,
  onMove,
  onClose,
}: ProductLineActionsProps) => {
  const open = line.status === 'open';
  const hasExtra = line.extra !== null;
  const extraOnly = hasExtra && !line.isNeeded;
  const bothParts = hasExtra && line.isNeeded;

  return (
    <SheetActions busy={busy} onCancel={onClose}>
      {open && (
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onAtHome}>
            Already at home
          </Button>
          {!extraOnly && (
            <Button type="button" variant="outline" disabled={busy} onClick={onChangeMenuAmount}>
              {bothParts ? 'Change menu amount' : 'Change amount'}
            </Button>
          )}
          {hasExtra && (
            <Button type="button" variant="outline" disabled={busy} onClick={onChangeExtraAmount}>
              {bothParts ? 'Change extra amount' : 'Change amount'}
            </Button>
          )}
          {bothParts && (
            <Button type="button" variant="outline" disabled={busy} onClick={onRemoveExtra}>
              Remove the extra
            </Button>
          )}
        </>
      )}
      {!isTaken(line) && <MoveButton onClick={onMove} />}
      {open && extraOnly && (
        <Button type="button" variant="destructive" disabled={busy} onClick={onRemoveExtra}>
          Delete
        </Button>
      )}
      {failure !== null && <p role="alert">{saveFailureMessage(failure, saveFailureMessages)}</p>}
    </SheetActions>
  );
};
