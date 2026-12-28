import { useState } from 'react';
import { cn } from '@/shared/ui/utils';
import { FridgeDrawing } from './fridge-drawing';

interface FridgeSwitchProps {
  closed: boolean;
  onClosedChange: (closed: boolean) => void;
}

export const FridgeSwitch = ({ closed, onClosedChange }: FridgeSwitchProps) => {
  // Only a door that was seen open can shut, so a page that opens in the dark does not wobble.
  const [wasOpen, setWasOpen] = useState(!closed);
  if (!closed && !wasOpen) {
    setWasOpen(true);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={closed}
      aria-label="Dark theme"
      className={cn(
        'fridge-switch -mr-1.5 shrink-0 rounded-xl p-1.5 focus-visible:outline-3 focus-visible:outline-offset-2',
        closed && wasOpen && 'fridge-shuts',
      )}
      onClick={() => {
        onClosedChange(!closed);
      }}
    >
      <FridgeDrawing />
    </button>
  );
};
