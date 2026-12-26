import { noAmounts, type ProductLine, type Store } from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import {
  amountFormSchema,
  optionalAmountFormSchema,
  toAmountFormValues,
  toExtraAmountFormValues,
} from '../amount-form-values';
import { calculatedText } from '../calculated-text';
import { isTaken } from '../line-changes';
import { useChangeLine, useChangeLineAmount, useChangeLineExtra } from '../queries';
import { AmountForm } from './amount-form';
import type { LineDialogProps } from './line-dialog-props';
import { MoveOptions } from './move-options';
import { ProductLineActions } from './product-line-actions';

interface ProductLineDialogProps extends LineDialogProps {
  line: ProductLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
}

export const ProductLineDialog = (props: ProductLineDialogProps) => {
  const { menuId, line, fallbackFocusRef, announce, onClose } = props;
  const changeLine = useChangeLine(menuId, line.id);
  const amount = useChangeLineAmount(menuId, line.id);
  const extra = useChangeLineExtra(menuId, line.id);
  const [view, setView] = useState<'actions' | 'amount' | 'extraAmount' | 'move'>('actions');
  const busy = amount.isPending || extra.isPending;
  // A line that has been taken in the meantime can no longer be moved.
  const shownView = view === 'move' && isTaken(line) ? 'actions' : view;
  const bothParts = line.extra !== null && line.isNeeded;
  const titles = {
    actions: line.name,
    amount: `${bothParts ? 'Menu amount' : 'Amount'} of ${line.name}`,
    extraAmount: `${bothParts ? 'Extra amount' : 'Amount'} of ${line.name}`,
    move: `Move ${line.name}`,
  };
  const calculated = calculatedText(line);
  const saved = (message: string): void => {
    announce(message);
    onClose();
  };

  return (
    <Dialog
      title={titles[shownView]}
      placement="bottom"
      busy={busy}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      {shownView === 'amount' && (
        <AmountForm
          initialValues={toAmountFormValues(line)}
          schema={amountFormSchema}
          intro={
            calculated !== null && (
              <p className="text-muted-foreground">The menu needs {calculated}.</p>
            )
          }
          resetLabel={line.customQuantity === null ? undefined : 'Use calculated amount'}
          save={amount.mutateAsync}
          onSaved={() => {
            saved(`The amount of ${line.name} was saved`);
          }}
          onCancel={onClose}
        />
      )}
      {shownView === 'extraAmount' && (
        <AmountForm
          initialValues={toExtraAmountFormValues(line.extra ?? noAmounts)}
          schema={optionalAmountFormSchema}
          save={(quantity) => extra.mutateAsync({ quantity })}
          onSaved={() => {
            saved(`The ${bothParts ? 'extra amount' : 'amount'} of ${line.name} was saved`);
          }}
          onCancel={onClose}
        />
      )}
      {shownView === 'move' && <MoveOptions {...props} />}
      {shownView === 'actions' && (
        <ProductLineActions
          line={line}
          busy={busy}
          failure={extra.error}
          onAtHome={() => {
            changeLine({ status: 'at_home' });
            saved(`${line.name} moved to Already at home`);
          }}
          onChangeMenuAmount={() => {
            setView('amount');
          }}
          onChangeExtraAmount={() => {
            setView('extraAmount');
          }}
          onRemoveExtra={() => {
            extra.mutate(null, {
              onSuccess: (kept) => {
                saved(
                  kept === null
                    ? `${line.name} was deleted`
                    : `The extra of ${line.name} was removed`,
                );
              },
            });
          }}
          onMove={() => {
            setView('move');
          }}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
};
