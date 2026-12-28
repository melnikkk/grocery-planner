import type { ComponentProps } from 'react';

interface SwitchProps extends Omit<ComponentProps<'button'>, 'onClick' | 'children'> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

// With forced colors, browsers drop the backgrounds: the border shows then, and the thumb gets the
// color of the text.
export const Switch = ({ checked, onCheckedChange, ...props }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    className="group flex h-6.5 w-11.5 shrink-0 items-center rounded-full border border-transparent bg-input px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 aria-checked:bg-primary"
    onClick={() => {
      onCheckedChange(!checked);
    }}
    {...props}
  >
    <span className="size-5 rounded-full bg-card group-aria-checked:translate-x-5 motion-safe:transition-transform forced-colors:bg-[ButtonText]" />
  </button>
);
