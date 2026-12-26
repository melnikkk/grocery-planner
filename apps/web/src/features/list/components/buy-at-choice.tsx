import { groupKeyOf, type ListGroup } from '@grocery-planner/shared';
import { useId } from 'react';
import { RadioChip } from '@/shared/ui/radio-chip';
import { groupTitle } from '../group-lines';

interface BuyAtChoiceProps {
  groups: ReadonlyArray<ListGroup>;
  chosen: string;
  onChoose: (key: string) => void;
}

export const BuyAtChoice = ({ groups, chosen, onChoose }: BuyAtChoiceProps) => {
  const radioName = useId();

  return (
    <fieldset className="min-w-0 shrink-0">
      <legend className="text-sm text-muted-foreground">Buy at</legend>
      <div className="flex max-h-[15dvh] flex-wrap gap-2 overflow-y-auto p-1">
        {groups.map((group) => (
          <RadioChip
            key={groupKeyOf(group)}
            name={radioName}
            label={groupTitle(group)}
            chosen={groupKeyOf(group) === chosen}
            onChoose={() => {
              onChoose(groupKeyOf(group));
            }}
          />
        ))}
      </div>
    </fieldset>
  );
};
