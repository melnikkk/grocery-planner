import { Check } from 'lucide-react';
import { chipClassName } from '@/shared/ui/chip-class-name';
import { cn } from '@/shared/ui/utils';

interface RadioChipProps {
  name: string;
  label: string;
  chosen: boolean;
  onChoose: () => void;
}

export const RadioChip = ({ name, label, chosen, onChoose }: RadioChipProps) => (
  <label
    className={cn(
      chipClassName(chosen),
      'relative cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foreground',
    )}
  >
    <input type="radio" name={name} className="sr-only" checked={chosen} onChange={onChoose} />
    {chosen && <Check aria-hidden className="size-4 shrink-0" />}
    <span className="min-w-0 break-words">{label}</span>
  </label>
);
