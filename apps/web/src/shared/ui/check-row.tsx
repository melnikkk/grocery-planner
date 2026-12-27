import type { ComponentProps } from 'react';

export const CheckRow = ({ children, ...props }: Omit<ComponentProps<'input'>, 'type'>) => (
  <li>
    <label className="flex min-h-16 cursor-pointer items-center gap-4 py-2 has-disabled:cursor-default">
      <input type="checkbox" className="size-5 shrink-0 accent-foreground" {...props} />
      <span className="min-w-0 flex-1 break-words">{children}</span>
    </label>
  </li>
);
