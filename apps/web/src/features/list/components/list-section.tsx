import { useId } from 'react';
import type { LineGroup } from '../group-lines';
import { LineRow } from './line-row';

export const ListSection = ({ group }: { group: LineGroup }) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h2 id={titleId} className="text-lg font-semibold break-words">
        {group.title}
      </h2>
      <ul className="divide-y border-y">
        {group.lines.map((line) => (
          <LineRow key={line.id} line={line} />
        ))}
      </ul>
    </section>
  );
};
