import type { ReactNode } from 'react';
import { DialogTrigger } from './dialog-trigger';

interface AddRowProps {
  label: ReactNode;
  onOpen: () => void;
}

export const AddRow = ({ label, onOpen }: AddRowProps) => (
  <DialogTrigger
    variant="ghost"
    className="w-full justify-start rounded-none border-b px-0 text-base"
    onClick={onOpen}
  >
    <span aria-hidden>+</span>
    <span>{label}</span>
  </DialogTrigger>
);
