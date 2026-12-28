import { Link } from 'react-router';
import { useSession } from '@/auth/session-context';

export const HouseholdLink = () => {
  const { household } = useSession().me;

  return (
    <Link
      to="/household"
      aria-label={`Open ${household.name}`}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-end rounded-full"
    >
      <span
        aria-hidden
        className="flex size-9 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground"
      >
        {Array.from(household.name)[0]?.toLocaleUpperCase()}
      </span>
    </Link>
  );
};
