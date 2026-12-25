import type { ReactNode } from 'react';
import { OpenButton } from './open-button';

interface OpenRowProps {
  onOpen: () => void;
  children: ReactNode;
}

export const OpenRow = ({ onOpen, children }: OpenRowProps) => (
  <li>
    <OpenButton onOpen={onOpen}>{children}</OpenButton>
  </li>
);
