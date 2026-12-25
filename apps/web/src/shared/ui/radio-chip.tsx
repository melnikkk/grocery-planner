import { Check } from 'lucide-react';
import { chipClassName } from './chip-class-name';
import { cn } from './utils';

interface RadioChipProps {
  name: string;
  label: string;
  // Read out instead of a label that is shortened to fit.
  fullLabel?: string;
  chosen: boolean;
  onChoose: () => void;
}

export const RadioChip = ({ name, label, fullLabel, chosen, onChoose }: RadioChipProps) => (
  <label
    className={cn(
      chipClassName(chosen),
      'relative cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
    )}
  >
    <input
      type="radio"
      name={name}
      aria-label={fullLabel}
      className="sr-only"
      checked={chosen}
      onChange={onChoose}
    />
    {chosen && <Check aria-hidden className="size-4 shrink-0" />}
    <span className="min-w-0 break-words">{label}</span>
  </label>
);
