import { Pencil, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { DialogTrigger } from './dialog-trigger';

interface ListRowProps {
  editLabel: string;
  onEdit: () => void;
  deleteLabel: string;
  onDelete: () => void;
  children: ReactNode;
}

export const ListRow = ({ editLabel, onEdit, deleteLabel, onDelete, children }: ListRowProps) => (
  <li className="flex min-h-16 items-center gap-1 py-2">
    <div className="min-w-0 flex-1 break-words">{children}</div>
    <DialogTrigger variant="ghost" size="icon" aria-label={editLabel} onClick={onEdit}>
      <Pencil aria-hidden className="size-5" />
    </DialogTrigger>
    <DialogTrigger variant="ghost" size="icon" aria-label={deleteLabel} onClick={onDelete}>
      <X aria-hidden className="size-5" />
    </DialogTrigger>
  </li>
);
