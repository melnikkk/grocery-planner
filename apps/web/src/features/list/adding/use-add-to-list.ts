import {
  oneOffInputSchema,
  type GroupTarget,
  type ListLine,
  type OneOffInput,
} from '@grocery-planner/shared';
import { useState } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { groupTitle } from '../group-targets';
import { useAddAsProduct, useAddListItem } from '../mutations';
import { saveFailureMessages } from '../save-failure-messages';

interface AddToListOptions {
  menuId: string;
  // The group chosen for what has none of its own.
  group: GroupTarget;
  announce: (message: string) => void;
  onAdded: () => void;
}

export const useAddToList = ({ menuId, group, announce, onAdded }: AddToListOptions) => {
  const { mutateAsync: addItem } = useAddListItem(menuId);
  const { mutateAsync: addAsProduct } = useAddAsProduct(menuId);
  const [error, setError] = useState<string>();
  // The mutation reports that it is pending too late to stop a double submit.
  const [saving, setSaving] = useState(false);

  const attempt = async (add: () => Promise<ListLine>): Promise<void> => {
    if (saving) {
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      const line = await add();
      onAdded();
      announce(`${line.name} was added to ${groupTitle(line.group)}`);
    } catch (failure) {
      setError(saveFailureMessage(failure, saveFailureMessages));
    }
    setSaving(false);
  };

  const addTyped = async (
    name: string,
    add: (input: OneOffInput) => Promise<ListLine>,
  ): Promise<void> => {
    const input = oneOffInputSchema.safeParse({ name, quantity: null, group });
    if (!input.success) {
      setError(input.error.issues[0]?.message);
      return;
    }
    await attempt(() => add(input.data));
  };

  return {
    saving,
    error,
    clearError: () => {
      setError(undefined);
    },
    addProduct: (productId: string) => attempt(() => addItem({ productId, quantity: null, group })),
    addOneOff: (name: string) => addTyped(name, addItem),
    saveAndAdd: (name: string) => addTyped(name, addAsProduct),
  };
};
