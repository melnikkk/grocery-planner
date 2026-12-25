import type { MenuLine, Store } from '@grocery-planner/shared';
import { useId, useRef, useState, type RefObject } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { useFocusFallback } from '@/shared/hooks/use-focus-fallback';
import { Button } from '@/shared/ui/button';
import { usualStoreFailureMessages } from '../save-failure-messages';

export type SetUsualStore = (change: { productId: string; storeId: string }) => Promise<void>;

interface UsualStoreOfferProps {
  line: MenuLine;
  store: Pick<Store, 'id' | 'name'>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  announce: (message: string) => void;
  setUsualStore: SetUsualStore;
  onDone: () => void;
}

const buttonClassName =
  'h-auto min-h-11 max-w-full shrink whitespace-normal break-words aria-disabled:opacity-50';

export const UsualStoreOffer = ({
  line,
  store,
  fallbackFocusRef,
  announce,
  setUsualStore,
  onDone,
}: UsualStoreOfferProps) => {
  const offerRef = useRef<HTMLFieldSetElement>(null);
  const questionId = useId();
  // The buttons are not disabled, which would take the focus from them.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  useFocusFallback(offerRef, fallbackFocusRef);

  const makeUsual = async (): Promise<void> => {
    if (saving) {
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      await setUsualStore({ productId: line.productId, storeId: store.id });
      announce(`${line.name} will be on the ${store.name} list from now on`);
      onDone();
    } catch (failure) {
      setError(saveFailureMessage(failure, usualStoreFailureMessages));
      setSaving(false);
    }
  };

  return (
    <fieldset
      ref={offerRef}
      aria-labelledby={questionId}
      className="min-w-0 space-y-2 border-b px-6 py-3"
    >
      <p id={questionId} className="text-sm break-words">
        Buy {line.name} at {store.name} every time?
      </p>
      {error !== undefined && (
        <p role="alert" className="text-sm break-words">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className={buttonClassName}
          aria-disabled={saving}
          onClick={() => void makeUsual()}
        >
          <span className="min-w-0 break-words">Always {store.name}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          className={buttonClassName}
          aria-disabled={saving}
          onClick={() => {
            if (!saving) {
              onDone();
            }
          }}
        >
          Just this list
        </Button>
      </div>
    </fieldset>
  );
};
