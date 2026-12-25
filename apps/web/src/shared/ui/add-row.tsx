import { DialogTrigger } from './dialog-trigger';

interface AddRowProps {
  label: string;
  onOpen: () => void;
}

export const AddRow = ({ label, onOpen }: AddRowProps) => (
  <DialogTrigger
    variant="ghost"
    className="w-full justify-start rounded-none border-b px-0 text-base"
    onClick={onOpen}
  >
    <span aria-hidden>+</span>
    {label}
  </DialogTrigger>
);
