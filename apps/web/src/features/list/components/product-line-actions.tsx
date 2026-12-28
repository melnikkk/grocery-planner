import type { ProductLine } from '@grocery-planner/shared';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { SheetActions } from '@/shared/ui/sheet-actions';
import { isTaken } from '../line-changes';
import type { PartsWording } from '../line-parts-wording';
import { saveFailureMessages } from '../save-failure-messages';
import { MoveButton } from './move-button';

interface ProductLineActionsProps {
  line: ProductLine;
  parts: PartsWording;
  busy: boolean;
  failure: Error | null;
  onAtHome: () => void;
  onChangeMenuAmount: () => void;
  onChangeExtraAmount: () => void;
  onRemoveExtra: () => void;
  buyOften: boolean;
  onToggleBuyOften: () => void;
  onMove: () => void;
  onClose: () => void;
}

export const ProductLineActions = ({
  line,
  parts: { menu, extra, removes },
  busy,
  failure,
  onAtHome,
  onChangeMenuAmount,
  onChangeExtraAmount,
  onRemoveExtra,
  buyOften,
  onToggleBuyOften,
  onMove,
  onClose,
}: ProductLineActionsProps) => {
  const open = line.status === 'open';

  return (
    <SheetActions busy={busy} onCancel={onClose}>
      {open && (
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onAtHome}>
            Already at home
          </Button>
          {menu.isPresent && (
            <Button type="button" variant="outline" disabled={busy} onClick={onChangeMenuAmount}>
              {menu.label}
            </Button>
          )}
          {extra.isPresent && (
            <Button type="button" variant="outline" disabled={busy} onClick={onChangeExtraAmount}>
              {extra.label}
            </Button>
          )}
          {removes === 'extra' && (
            <Button type="button" variant="outline" disabled={busy} onClick={onRemoveExtra}>
              Remove the extra
            </Button>
          )}
        </>
      )}
      {extra.isPresent && (
        <Button type="button" variant="outline" disabled={busy} onClick={onToggleBuyOften}>
          {buyOften ? 'Remove “buy often” mark' : 'Mark as “buy often”'}
        </Button>
      )}
      {!isTaken(line) && <MoveButton onClick={onMove} />}
      {open && removes === 'line' && (
        <Button type="button" variant="destructiveOutline" disabled={busy} onClick={onRemoveExtra}>
          Delete
        </Button>
      )}
      {failure !== null && (
        <ErrorMessage>{saveFailureMessage(failure, saveFailureMessages)}</ErrorMessage>
      )}
    </SheetActions>
  );
};
