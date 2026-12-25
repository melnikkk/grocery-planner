import { Check } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/ui/utils';

interface FilterChipProps {
  label: string;
  search: string;
  chosen: boolean;
}

export const FilterChip = ({ label, search, chosen }: FilterChipProps) => (
  <li className="max-w-full">
    <Link
      to={{ search }}
      replace
      aria-current={chosen ? 'true' : undefined}
      className={cn(
        buttonVariants({ variant: chosen ? 'default' : 'outline' }),
        'h-auto min-h-11 max-w-full rounded-full text-center break-words whitespace-normal transition-none',
        chosen && 'font-bold',
      )}
    >
      {chosen && <Check aria-hidden className="size-4 shrink-0" />}
      <span className="min-w-0 break-words">{label}</span>
    </Link>
  </li>
);
