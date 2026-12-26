import { useState, type ReactNode } from 'react';
import { MoreButton } from './more-button';

interface ActionsButtonProps {
  label: string;
  children: (close: () => void) => ReactNode;
}

export const ActionsButton = ({ label, children }: ActionsButtonProps) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <MoreButton
        label={label}
        onOpen={() => {
          setOpen(true);
        }}
      />
      {open &&
        children(() => {
          setOpen(false);
        })}
    </>
  );
};
