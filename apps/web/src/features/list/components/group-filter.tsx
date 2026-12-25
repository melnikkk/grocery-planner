import { FilterChip } from '@/shared/ui/filter-chip';
import type { LineGroup } from '../group-lines';

interface GroupFilterProps {
  groups: ReadonlyArray<LineGroup>;
  chosen: string | null;
}

export const GroupFilter = ({ groups, chosen }: GroupFilterProps) => (
  <nav aria-label="Show">
    <ul className="flex flex-wrap gap-2">
      <FilterChip label="Everything" search="" chosen={chosen === null} />
      {groups.map((group) => (
        <FilterChip
          key={group.key}
          label={group.title}
          search={`?group=${encodeURIComponent(group.key)}`}
          chosen={chosen === group.key}
        />
      ))}
    </ul>
  </nav>
);
