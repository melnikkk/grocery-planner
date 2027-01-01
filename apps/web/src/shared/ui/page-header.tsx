import type { ReactNode, RefObject } from 'react';

interface PageHeaderProps {
  title: ReactNode;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  back?: ReactNode;
  children?: ReactNode;
}

export const PageHeader = ({ title, headingRef, back, children }: PageHeaderProps) => (
  <header className="flex items-center justify-between gap-3">
    <div className="flex min-w-0 items-center gap-1">
      {back}
      <h1
        ref={headingRef}
        tabIndex={headingRef === undefined ? undefined : -1}
        className="min-w-0 text-2xl font-semibold break-words"
      >
        {title}
      </h1>
    </div>
    {children}
  </header>
);
