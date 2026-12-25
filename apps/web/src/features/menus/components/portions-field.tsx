import { portionsSchema, type MenuDish } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { useChangeDishPortions } from '../queries';
import { unsavedChange } from '../unsaved-change';
import { SaveRetry } from '@/shared/ui/save-retry';

export const PortionsField = ({ menuId, dish }: { menuId: string; dish: MenuDish }) => {
  const change = useChangeDishPortions(menuId, dish.id);
  // Set only while the field is edited, so that live updates reach it at any other time.
  const [draft, setDraft] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const { failed, latest } = unsavedChange(change, dish.portions);

  const commit = (): void => {
    if (draft === undefined) {
      return;
    }
    const parsed = portionsSchema.safeParse(Number(draft));
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message);
      return;
    }
    setDraft(undefined);
    if (parsed.data !== latest) {
      change.mutate(parsed.data);
    }
  };

  return (
    <div className="space-y-2">
      <Field label="Portions" error={problem}>
        {(field) => (
          <Input
            ref={inputRef}
            inputMode="numeric"
            autoComplete="off"
            aria-label={`Portions of ${dish.recipe.name}`}
            value={draft ?? latest.toString()}
            onChange={(event) => {
              setDraft(event.target.value);
              setProblem(undefined);
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                commit();
              }
            }}
            {...field}
          />
        )}
      </Field>
      {failed && (
        <SaveRetry
          label={`Try again to save the portions of ${dish.recipe.name}`}
          onRetry={() => {
            inputRef.current?.focus();
            change.mutate(latest);
          }}
        />
      )}
    </div>
  );
};
