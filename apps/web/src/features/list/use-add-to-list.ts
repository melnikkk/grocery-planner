import {
  oneOffInputSchema,
  productInputSchema,
  type GroupTarget,
  type ListLine,
  type Product,
  type ProductInput,
} from '@grocery-planner/shared';
import { useState } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { groupTitle } from './group-lines';
import { useAddListItem } from './queries';
import { saveFailureMessages } from './save-failure-messages';

export type CreateProduct = (input: ProductInput) => Promise<Product>;

interface AddToListOptions {
  menuId: string;
  // The group chosen for what has none of its own.
  group: GroupTarget;
  createProduct: CreateProduct;
  announce: (message: string) => void;
  onAdded: () => void;
}

export const useAddToList = ({
  menuId,
  group,
  createProduct,
  announce,
  onAdded,
}: AddToListOptions) => {
  const { mutateAsync } = useAddListItem(menuId);
  const [error, setError] = useState<string>();
  // The mutation reports that it is pending too late to stop a double submit.
  const [saving, setSaving] = useState(false);

  const attempt = async (add: () => Promise<void>): Promise<void> => {
    if (saving) {
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      await add();
    } catch (failure) {
      setError(saveFailureMessage(failure, saveFailureMessages));
    }
    setSaving(false);
  };

  const added = (line: ListLine): void => {
    onAdded();
    announce(`${line.name} was added to ${groupTitle(line.group)}`);
  };

  const addProductExtra = async (productId: string): Promise<void> => {
    added(await mutateAsync({ productId, quantity: null, group }));
  };

  return {
    saving,
    error,
    clearError: () => {
      setError(undefined);
    },
    addProduct: (productId: string) => attempt(() => addProductExtra(productId)),
    addOneOff: async (name: string): Promise<void> => {
      const input = oneOffInputSchema.safeParse({ name, quantity: null, group });
      if (!input.success) {
        setError(input.error.issues[0]?.message);
        return;
      }
      await attempt(async () => {
        added(await mutateAsync(input.data));
      });
    },
    saveAndAdd: async (name: string): Promise<void> => {
      const input = productInputSchema.safeParse({
        name,
        unit: 'pcs',
        storeId: group.kind === 'store' ? group.storeId : null,
        buyFresh: false,
        pack: null,
        brandNote: null,
      });
      if (!input.success) {
        setError(input.error.issues[0]?.message);
        return;
      }
      await attempt(async () => {
        const product = await createProduct(input.data);
        try {
          await addProductExtra(product.id);
        } catch {
          setError(
            `${product.name} was saved to Products, but not added to the list. Press Enter to add it.`,
          );
        }
      });
    },
  };
};
