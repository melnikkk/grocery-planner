import { Link } from 'react-router';
import { buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/ui/utils';
import { useMenus } from '../queries';

export const MissingListMenu = () => {
  // Asked for again, so that the way out does not lead back to the missing menu.
  useMenus();

  return (
    <>
      <p role="alert">This menu does not exist.</p>
      <Link to="/shopping" className={cn(buttonVariants({ variant: 'outline' }), 'self-start')}>
        Go to the current list
      </Link>
    </>
  );
};
