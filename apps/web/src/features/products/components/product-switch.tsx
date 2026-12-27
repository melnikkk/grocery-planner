import type { ComponentProps } from 'react';

export const ProductSwitch = ({ children, ...props }: Omit<ComponentProps<'input'>, 'type'>) => (
  <label className="flex min-h-11 items-center gap-3 font-medium">
    <input type="checkbox" className="size-5 accent-foreground" {...props} />
    {children}
  </label>
);
