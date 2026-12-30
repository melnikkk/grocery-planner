import type { RestrictionType } from '@grocery-planner/shared';
import { ThumbsDown, TriangleAlert, type LucideIcon } from 'lucide-react';
import { SpokenPause } from '@/shared/ui/spoken-pause';
import { cn } from '@/shared/ui/utils';
import { foodWarningsFor } from './food-warnings-for';
import { useEaters } from '../queries';

const looks: Readonly<Record<RestrictionType, { icon: LucideIcon; className: string }>> = {
  allergy: {
    icon: TriangleAlert,
    className: 'rounded-md bg-destructive px-2 py-0.5 font-semibold text-background',
  },
  dislike: { icon: ThumbsDown, className: 'text-muted-foreground' },
};

interface FoodWarningsProps {
  productIds: ReadonlyArray<string>;
}

// Only spans, because the warnings are part of labels and buttons.
export const FoodWarnings = ({ productIds }: FoodWarningsProps) => {
  const { data: eaters = [] } = useEaters();

  return foodWarningsFor(eaters, productIds).map(({ id, type, text }) => {
    const { icon: Icon, className } = looks[type];
    return (
      <span key={id} className="mt-1 block text-sm">
        <SpokenPause />
        {/* An inline box, which the line through a taken item does not cross. */}
        <span className={cn('inline-flex max-w-full items-center gap-1.5', className)}>
          <Icon aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 break-words">{text}</span>
        </span>
      </span>
    );
  });
};
