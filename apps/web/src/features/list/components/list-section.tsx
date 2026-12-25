import { useId, type ReactNode } from 'react';

export const ListSection = ({ title, children }: { title: string; children: ReactNode }) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h2 id={titleId} className="text-lg font-semibold break-words">
        {title}
      </h2>
      <ul className="divide-y border-y">{children}</ul>
    </section>
  );
};
