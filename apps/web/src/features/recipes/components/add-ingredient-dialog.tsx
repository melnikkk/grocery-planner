import type { Product } from '@grocery-planner/shared';
import { useState, type RefObject } from 'react';
import { QuickProductForm } from '@/features/products/components/quick-product-form';
import { useAddProduct, useProducts } from '@/features/products/queries';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { QueryContent } from '@/shared/ui/query-content';
import { IngredientPicker } from './ingredient-picker';

interface AddIngredientDialogProps {
  addedIds: ReadonlySet<string>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onPick: (product: Product) => void;
  onCancel: () => void;
}

const focusOnMount = (element: HTMLElement | null): void => {
  element?.focus();
};

export const AddIngredientDialog = ({
  addedIds,
  fallbackFocusRef,
  onPick,
  onCancel,
}: AddIngredientDialogProps) => {
  const products = useProducts();
  const { mutateAsync, isPending } = useAddProduct();
  const [search, setSearch] = useState('');
  const [step, setStep] = useState<'pick' | 'create' | 'back'>('pick');

  return (
    <Dialog
      title={step === 'create' ? 'New product' : 'Add an ingredient'}
      busy={isPending}
      fallbackFocusRef={fallbackFocusRef}
      onCancel={onCancel}
    >
      {step === 'create' ? (
        <QuickProductForm
          initialName={search.trim()}
          save={mutateAsync}
          onSaved={onPick}
          onCancel={() => {
            setStep('back');
          }}
        />
      ) : (
        <>
          <QueryContent query={products} name="products">
            {(loaded) => (
              <IngredientPicker
                products={loaded}
                addedIds={addedIds}
                search={search}
                onSearchChange={setSearch}
                onPick={onPick}
              />
            )}
          </QueryContent>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              ref={step === 'back' ? focusOnMount : undefined}
              type="button"
              variant="outline"
              onClick={() => {
                setStep('create');
              }}
            >
              Create a new product
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
};
