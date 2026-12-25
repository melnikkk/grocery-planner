import { Ellipsis } from 'lucide-react';
import { DialogTrigger } from './dialog-trigger';

interface MoreButtonProps {
  label: string;
  onOpen: () => void;
}

export const MoreButton = ({ label, onOpen }: MoreButtonProps) => (
  <DialogTrigger variant="ghost" size="icon" aria-label={label} onClick={onOpen}>
    <Ellipsis aria-hidden className="size-5" />
  </DialogTrigger>
);
