import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { DialogTrigger } from './dialog-trigger';

interface OpenRowProps {
  onOpen: () => void;
  children: ReactNode;
}

export const OpenRow = ({ onOpen, children }: OpenRowProps) => (
  <li>
    <DialogTrigger
      variant="ghost"
      className="h-auto min-h-16 w-full justify-between gap-3 px-0 py-2 text-left text-base font-normal whitespace-normal"
      onClick={onOpen}
    >
      <span className="min-w-0 flex-1 break-words">{children}</span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </DialogTrigger>
  </li>
);
