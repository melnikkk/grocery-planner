import { useId, type ReactNode } from 'react';

interface ListSectionProps {
  title: string;
  progress?: ReactNode;
  children: ReactNode;
}

export const ListSection = ({ title, progress, children }: ListSectionProps) => {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h2 className="flex flex-wrap items-baseline justify-between gap-x-3 text-lg font-semibold">
        <span id={titleId} className="min-w-0 break-words">
          {title}
        </span>
        {progress}
      </h2>
      <ul className="divide-y border-y">{children}</ul>
    </section>
  );
};
