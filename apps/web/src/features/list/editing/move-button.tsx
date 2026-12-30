import { Button } from '@/shared/ui/button';

export const MoveButton = ({ onClick }: { onClick: () => void }) => (
  <Button type="button" variant="outline" onClick={onClick}>
    Move to another store
  </Button>
);
