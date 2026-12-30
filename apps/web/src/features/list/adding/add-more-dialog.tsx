import {
  amountText,
  countedNeed,
  partsText,
  type GroupTarget,
  type Product,
  type ProductLine,
  type Quantity,
} from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import { amountFormSchema, emptyAmountFormValues } from '../amount/amount-form-values';
import { groupTitle } from '../group-targets';
import { listedText, withMoreExtra } from './product-lines';
import { useAddListItem } from '../mutations';
import { AmountForm } from '../amount/amount-form';

interface AddMoreDialogProps {
  menuId: string;
  product: Product;
  // The lines of the product on this list.
  lines: ReadonlyArray<ProductLine>;
  group: GroupTarget;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  onAdded: () => void;
  onClose: () => void;
}

export const AddMoreDialog = ({
  menuId,
  product,
  lines,
  group,
  fallbackFocusRef,
  announce,
  onAdded,
  onClose,
}: AddMoreDialogProps) => {
  const { mutateAsync, isPending } = useAddListItem(menuId);
  const open = lines.find(({ status }) => status === 'open');

  const preview = (quantity: Quantity) => {
    if (open === undefined) {
      return null;
    }
    const after = withMoreExtra(quantity, open);
    const parts = partsText(after);
    return (
      <>
        <p className="font-medium">
          {after.name} {amountText({ need: countedNeed(after), pack: after.pack })}
        </p>
        {parts !== null && <p className="text-muted-foreground">{parts}</p>}
      </>
    );
  };

  return (
    <Dialog
      title={`Add more ${product.name}`}
      placement="bottom"
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onClose}
    >
      <AmountForm
        initialValues={emptyAmountFormValues(product.unit)}
        schema={amountFormSchema}
        submitLabel="Add"
        intro={
          lines.length > 0 && (
            <div className="space-y-2 break-words text-muted-foreground">
              <p>{listedText(lines)}</p>
              {open === undefined && <p>Only what is missing is added, as a new line.</p>}
            </div>
          )
        }
        preview={preview}
        save={(quantity) => mutateAsync({ productId: product.id, quantity, group })}
        onSaved={(line) => {
          announce(
            line.status === 'open'
              ? `${line.name} was added to ${groupTitle(line.group)}`
              : `${line.name}: what is already taken or at home covers it`,
          );
          onAdded();
          onClose();
        }}
        onCancel={onClose}
      />
    </Dialog>
  );
};
