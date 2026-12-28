import type { ComponentProps } from 'react';
import { Checkbox } from '@/shared/ui/checkbox';

export const ProductSwitch = ({ children, ...props }: Omit<ComponentProps<'input'>, 'type'>) => (
  <label className="flex min-h-11 items-center gap-3 font-medium">
    <Checkbox {...props} />
    {children}
  </label>
);
