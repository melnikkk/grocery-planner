import type { ProductLine } from '@grocery-planner/shared';

// How the dialog of a product line speaks of its menu part and its extra part. The parts are
// told apart only on a line that has both. A title stays when a live update removes its part.
export const partsWording = ({ name, extra, isNeeded }: ProductLine) => {
  const hasExtra = extra !== null;
  const both = hasExtra && isNeeded;
  return {
    menu: {
      isPresent: !hasExtra || isNeeded,
      label: both ? 'Change menu amount' : 'Change amount',
      title: `${both ? 'Menu amount' : 'Amount'} of ${name}`,
      saved: `The amount of ${name} was saved`,
    },
    extra: {
      isPresent: hasExtra,
      label: both ? 'Change extra amount' : 'Change amount',
      title: `${both ? 'Extra amount' : 'Amount'} of ${name}`,
      saved: `The ${both ? 'extra amount' : 'amount'} of ${name} was saved`,
    },
    // Without a menu part, removing the extra removes the line.
    removes: hasExtra ? (isNeeded ? 'extra' : 'line') : null,
  };
};

export type PartsWording = ReturnType<typeof partsWording>;
