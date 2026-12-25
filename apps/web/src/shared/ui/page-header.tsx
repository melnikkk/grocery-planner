import type { ReactNode, RefObject } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}

export const PageHeader = ({ title, headingRef, children }: PageHeaderProps) => (
  <header className="flex items-center justify-between gap-3">
    <h1
      ref={headingRef}
      tabIndex={headingRef === undefined ? undefined : -1}
      className="min-w-0 text-2xl font-semibold break-words"
    >
      {title}
    </h1>
    {children}
  </header>
);
