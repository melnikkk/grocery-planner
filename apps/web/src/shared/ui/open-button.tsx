import { ChevronRight } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { DialogTrigger } from './dialog-trigger';

interface OpenButtonProps {
  ref?: Ref<HTMLButtonElement>;
  onOpen: () => void;
  children: ReactNode;
}

export const OpenButton = ({ ref, onOpen, children }: OpenButtonProps) => (
  <DialogTrigger
    ref={ref}
    variant="ghost"
    className="h-auto min-h-16 w-full justify-between gap-3 rounded-none px-2 py-2 text-left text-base font-normal whitespace-normal"
    onClick={onOpen}
  >
    <span className="min-w-0 flex-1 break-words">{children}</span>
    <ChevronRight aria-hidden className="size-5 shrink-0" />
  </DialogTrigger>
);
