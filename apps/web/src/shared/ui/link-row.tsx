import { Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { DialogTrigger } from './dialog-trigger';

interface LinkRowProps {
  to: string;
  actionsLabel: string;
  onActions: () => void;
  children: ReactNode;
}

export const LinkRow = ({ to, actionsLabel, onActions, children }: LinkRowProps) => (
  <li className="flex items-center gap-1">
    <Link
      to={to}
      className="flex min-h-14 min-w-0 flex-1 items-center py-2 font-medium underline-offset-4 hover:underline"
    >
      <span className="min-w-0 break-words">{children}</span>
    </Link>
    <DialogTrigger variant="ghost" size="icon" aria-label={actionsLabel} onClick={onActions}>
      <Ellipsis aria-hidden className="size-5" />
    </DialogTrigger>
  </li>
);
