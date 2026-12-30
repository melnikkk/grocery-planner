import { QueryContent } from '@/shared/ui/query-content';
import { useEaters } from '../queries';

// Says when warnings can be missing, so that their absence is not taken for safety.
export const FoodWarningsNotice = () => (
  <QueryContent query={useEaters()} name="allergies and dislikes">
    {() => null}
  </QueryContent>
);
