import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from './button';
import { cn } from './utils';

interface BackLinkProps {
  to: string;
  label: string;
}

export const BackLink = ({ to, label }: BackLinkProps) => (
  <Link
    to={to}
    aria-label={label}
    className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), '-ml-3')}
  >
    <ChevronLeft aria-hidden className="size-5" />
  </Link>
);
