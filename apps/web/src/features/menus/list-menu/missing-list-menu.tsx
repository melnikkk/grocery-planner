import { Link } from 'react-router';
import { buttonVariants } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { cn } from '@/shared/ui/utils';
import { useMenus } from '../queries';

export const MissingListMenu = () => {
  // Asked for again, so that the way out does not lead back to the missing menu.
  useMenus();

  return (
    <>
      <ErrorMessage>This menu does not exist.</ErrorMessage>
      <Link to="/shopping" className={cn(buttonVariants({ variant: 'outline' }), 'self-start')}>
        Go to the current list
      </Link>
    </>
  );
};
