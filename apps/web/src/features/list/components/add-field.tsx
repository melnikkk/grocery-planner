import {
  groupKeyOf,
  type ListGroup,
  type ListLine,
  type Product,
  type Store,
} from '@grocery-planner/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Input } from '@/shared/ui/input';
import { choosableGroups, targetOfKey } from '../group-targets';
import { linesOfProduct } from '../product-lines';
import { suggestionsFor } from '../suggestions';
import { useAddToList, type CreateProduct } from '../use-add-to-list';
import { AddMoreDialog } from './add-more-dialog';
import { BuyAtChoice } from './buy-at-choice';
import { ProductSuggestions } from './product-suggestions';

interface AddFieldProps {
  menuId: string;
  lines: ReadonlyArray<ListLine>;
  stores: ReadonlyArray<Store>;
  products: UseQueryResult<ReadonlyArray<Product>>;
  createProduct: CreateProduct;
  // The key of the group being viewed, or null for every group.
  viewed: string | null;
  announce: (message: string) => void;
}

// A tap must not take the focus from the field, which would close the phone keyboard.
const keepFocus = (event: MouseEvent): void => {
  event.preventDefault();
};

export const AddField = ({
  menuId,
  lines,
  stores,
  products,
  createProduct,
  viewed,
  announce,
}: AddFieldProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [name, setName] = useState('');
  const [moreOf, setMoreOf] = useState<Product>();
  const [choice, setChoice] = useState<{ viewed: string | null; key?: string }>({ viewed });
  if (choice.viewed !== viewed) {
    setChoice({ viewed });
  }
  const groups: Array<ListGroup> = choosableGroups(stores);
  const offered = (key: string | null | undefined): string | undefined =>
    groups.map(groupKeyOf).find((offeredKey) => offeredKey === key);
  const chosen = offered(choice.key) ?? offered(viewed) ?? 'any';
  const group = targetOfKey(chosen);
  const typed = name.trim() !== '';
  const clear = (): void => {
    setName('');
  };
  const { saving, error, clearError, addProduct, addOneOff, saveAndAdd } = useAddToList({
    menuId,
    group,
    createProduct,
    announce,
    onAdded: clear,
  });
  const listed = new Set(lines.flatMap((line) => (line.kind === 'product' ? line.productId : [])));

  // The buttons of the suggestions go once something is added, so the field takes the focus.
  const fromField = (add: () => void): void => {
    inputRef.current?.focus();
    add();
  };
  const choose = (product: Product): void => {
    fromField(() => {
      if (saving) {
        return;
      }
      if (listed.has(product.id)) {
        clearError();
        setMoreOf(product);
      } else {
        void addProduct(product.id);
      }
    });
  };
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!typed) {
      return;
    }
    const { exact } = suggestionsFor(products.data ?? [], name);
    if (exact === undefined) {
      fromField(() => void addOneOff(name));
    } else {
      choose(exact);
    }
  };

  return (
    <>
      <form noValidate className="space-y-2 px-6 py-3" onSubmit={submit}>
        {typed && (
          <div
            className="flex max-h-[40dvh] flex-col gap-2"
            role="presentation"
            onMouseDown={keepFocus}
          >
            <ProductSuggestions
              typed={name}
              products={products}
              stores={stores}
              listed={listed}
              saving={saving}
              onChoose={choose}
              onAddOnce={() => {
                fromField(() => void addOneOff(name));
              }}
              onSave={() => {
                fromField(() => void saveAndAdd(name));
              }}
            />
            <BuyAtChoice
              groups={groups}
              chosen={chosen}
              onChoose={(key) => {
                setChoice({ viewed, key });
              }}
            />
          </div>
        )}
        {error !== undefined && (
          <p id={errorId} role="alert" className="text-sm break-words">
            {error}
          </p>
        )}
        <Input
          ref={inputRef}
          aria-label="Add to the list"
          aria-describedby={error === undefined ? undefined : errorId}
          placeholder="+ Add coffee, napkins…"
          autoComplete="off"
          enterKeyHint="done"
          readOnly={saving}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            clearError();
          }}
        />
      </form>
      {moreOf !== undefined && (
        <AddMoreDialog
          menuId={menuId}
          product={moreOf}
          lines={linesOfProduct(lines, moreOf.id)}
          group={group}
          fallbackFocusRef={inputRef}
          announce={announce}
          onAdded={clear}
          onClose={() => {
            setMoreOf(undefined);
          }}
        />
      )}
    </>
  );
};
