import { extraInputSchema, groupKeyOf, type ListGroup, type Store } from '@grocery-planner/shared';
import { useId, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { groupTitle } from '../group-lines';
import { extraGroups, targetOfKey } from '../group-targets';
import { useAddExtra } from '../queries';
import { saveFailureMessages } from '../save-failure-messages';
import { RadioChip } from './radio-chip';

interface AddFieldProps {
  menuId: string;
  stores: ReadonlyArray<Store>;
  // The key of the group being viewed, or null for every group.
  viewed: string | null;
  announce: (message: string) => void;
}

// A tap must not take the focus from the field, which would close the phone keyboard.
const keepFocus = (event: MouseEvent): void => {
  event.preventDefault();
};

export const AddField = ({ menuId, stores, viewed, announce }: AddFieldProps) => {
  const { mutateAsync } = useAddExtra(menuId);
  const inputRef = useRef<HTMLInputElement>(null);
  const radioName = useId();
  const errorId = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  // The mutation reports that it is pending too late to stop a double submit.
  const [saving, setSaving] = useState(false);
  const [choice, setChoice] = useState<{ viewed: string | null; key?: string }>({ viewed });
  if (choice.viewed !== viewed) {
    setChoice({ viewed });
  }
  const groups: Array<ListGroup> = extraGroups(stores);
  const offered = (key: string | null | undefined): string | undefined =>
    groups.map(groupKeyOf).find((offeredKey) => offeredKey === key);
  const chosen = offered(choice.key) ?? offered(viewed) ?? 'any';
  const typed = name.trim() !== '';

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    inputRef.current?.focus();
    if (saving || !typed) {
      return;
    }
    const input = extraInputSchema.safeParse({ name, quantity: null, group: targetOfKey(chosen) });
    if (!input.success) {
      setError(input.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      const added = await mutateAsync(input.data);
      setName('');
      announce(`${added.name} was added to ${groupTitle(added.group)}`);
    } catch (failure) {
      setError(saveFailureMessage(failure, saveFailureMessages));
    }
    setSaving(false);
  };

  return (
    <form
      noValidate
      className="sticky bottom-(--tab-bar-height) -mx-6 mt-auto space-y-2 border-t bg-background px-6 py-3"
      onSubmit={(event) => void submit(event)}
    >
      {typed && (
        <fieldset className="min-w-0">
          <legend className="text-sm text-muted-foreground">Buy at</legend>
          <div
            className="flex max-h-[25dvh] flex-wrap gap-2 overflow-y-auto p-1"
            role="presentation"
            onMouseDown={keepFocus}
          >
            {groups.map((group) => (
              <RadioChip
                key={groupKeyOf(group)}
                name={radioName}
                label={groupTitle(group)}
                chosen={groupKeyOf(group) === chosen}
                onChoose={() => {
                  setChoice({ viewed, key: groupKeyOf(group) });
                }}
              />
            ))}
          </div>
        </fieldset>
      )}
      {error !== undefined && (
        <p id={errorId} role="alert" className="text-sm break-words">
          {error}
        </p>
      )}
      <div className="flex gap-2">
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
            setError(undefined);
          }}
        />
        {typed && (
          <Button type="submit" onMouseDown={keepFocus}>
            Add
          </Button>
        )}
      </div>
    </form>
  );
};
