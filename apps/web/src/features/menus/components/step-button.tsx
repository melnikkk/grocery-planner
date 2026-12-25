import { portionsSchema } from '@grocery-planner/shared';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';

interface StepButtonProps {
  label: string;
  icon: LucideIcon;
  next: number;
  onChange: (portions: number) => void;
}

export const StepButton = ({ label, icon: Icon, next, onChange }: StepButtonProps) => {
  const allowed = portionsSchema.safeParse(next).success;

  // Not disabled, which would drop the focus of the tap that reached the limit.
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      aria-disabled={!allowed}
      onClick={() => {
        if (allowed) {
          onChange(next);
        }
      }}
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  );
};
