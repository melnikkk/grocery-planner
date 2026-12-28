import type { ComponentProps } from 'react';
import { Checkbox } from './checkbox';

export const CheckRow = ({ children, ...props }: Omit<ComponentProps<'input'>, 'type'>) => (
  <li>
    <label className="flex min-h-16 cursor-pointer items-center gap-4 py-2 has-disabled:cursor-default">
      <Checkbox {...props} />
      <span className="min-w-0 flex-1 break-words">{children}</span>
    </label>
  </li>
);
