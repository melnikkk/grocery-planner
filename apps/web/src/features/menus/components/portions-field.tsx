import { portionsSchema, type MenuDish } from '@grocery-planner/shared';
import { useRef, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { useChangeDishPortions } from '../queries';

export const PortionsField = ({ menuId, dish }: { menuId: string; dish: MenuDish }) => {
  const { mutate, variables, isPending, isError } = useChangeDishPortions(menuId, dish.id);
  // Set only while the field is edited, so that live updates reach it at any other time.
  const [draft, setDraft] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  // A request that timed out can still have been saved, which the refetched dish shows.
  const failed = isError && variables !== dish.portions;
  const sent = isPending || failed ? variables : undefined;
  const latest = sent ?? dish.portions;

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
      mutate(parsed.data);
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
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert">Not saved</p>
          <Button
            type="button"
            variant="outline"
            aria-label={`Try again to save the portions of ${dish.recipe.name}`}
            onClick={() => {
              inputRef.current?.focus();
              mutate(variables);
            }}
          >
            Try again
          </Button>
        </div>
      )}
    </div>
  );
};
