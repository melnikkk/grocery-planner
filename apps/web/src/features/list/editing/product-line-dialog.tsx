import { noAmounts, type Product, type ProductLine, type Store } from '@grocery-planner/shared';
import { useMutation, type UseQueryResult } from '@tanstack/react-query';
import { useState } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import {
  amountFormSchema,
  optionalAmountFormSchema,
  toAmountFormValues,
  toExtraAmountFormValues,
} from '../amount/amount-form-values';
import { calculatedText } from '../calculated-text';
import { isTaken } from '../line-changes';
import { partsWording } from './line-parts-wording';
import { useChangeLine } from '../use-line-changes';
import { useChangeLineAmount, useChangeLineExtra } from '../mutations';
import { AmountForm } from '../amount/amount-form';
import type { LineDialogProps } from './line-dialog-props';
import { MoveOptions } from './move-options';
import { ProductLineActions } from './product-line-actions';

export type SetBuyOften = (change: { productId: string; buyOften: boolean }) => Promise<void>;

interface ProductLineDialogProps extends LineDialogProps {
  line: ProductLine;
  stores: UseQueryResult<ReadonlyArray<Store>>;
  products: UseQueryResult<ReadonlyArray<Product>>;
  setBuyOften: SetBuyOften;
}

export const ProductLineDialog = (props: ProductLineDialogProps) => {
  const { menuId, line, products, setBuyOften, fallbackFocusRef, announce, onClose } = props;
  const changeLine = useChangeLine(menuId, line.id);
  const amount = useChangeLineAmount(menuId, line.id);
  const extra = useChangeLineExtra(menuId, line.id);
  const [view, setView] = useState<'actions' | 'amount' | 'extraAmount' | 'move'>('actions');
  const mark = useMutation({ mutationFn: setBuyOften });
  const busy = amount.isPending || extra.isPending || mark.isPending;
  // A line that has been taken in the meantime can no longer be moved.
  const shownView = view === 'move' && isTaken(line) ? 'actions' : view;
  const parts = partsWording(line);
  const buyOften = products.data?.find(({ id }) => id === line.productId)?.buyOften ?? false;
  const titles = {
    actions: line.name,
    amount: parts.menu.title,
    extraAmount: parts.extra.title,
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
            saved(parts.menu.saved);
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
            saved(parts.extra.saved);
          }}
          onCancel={onClose}
        />
      )}
      {shownView === 'move' && <MoveOptions {...props} />}
      {shownView === 'actions' && (
        <ProductLineActions
          line={line}
          parts={parts}
          busy={busy}
          failure={extra.error ?? mark.error}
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
          buyOften={buyOften}
          onToggleBuyOften={() => {
            mark.mutate(
              { productId: line.productId, buyOften: !buyOften },
              {
                onSuccess: () => {
                  saved(
                    buyOften
                      ? `${line.name} is no longer marked as “buy often”`
                      : `${line.name} is marked as “buy often”`,
                  );
                },
              },
            );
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
