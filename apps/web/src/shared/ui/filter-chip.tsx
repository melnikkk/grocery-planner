import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { chipClassName } from './chip-class-name';

interface FilterChipProps {
  label: ReactNode;
  search: string;
  chosen: boolean;
}

export const FilterChip = ({ label, search, chosen }: FilterChipProps) => (
  <li className="max-w-full">
    <Link
      to={{ search }}
      replace
      aria-current={chosen ? 'true' : undefined}
      className={chipClassName(chosen)}
    >
      {chosen && <Check aria-hidden className="size-4 shrink-0" />}
      <span className="min-w-0 break-words">{label}</span>
    </Link>
  </li>
);
