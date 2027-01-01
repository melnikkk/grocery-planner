import { menuPartOf } from './counted-need';
import type { CountedLine } from './line-parts';
import type { Need } from './need';
import { packsToBuy } from './packs';
import { toSteps } from './to-steps';
import type { Quantity } from './units';

const toHundredths = (value: number): number => toSteps(value, 100) / 100;

const measureText = (amount: number, unit: 'g' | 'ml', largeUnit: 'kg' | 'l'): string => {
  const shown = amount < 10 ? Math.max(toHundredths(amount), 0.01) : toSteps(amount, 1);
  // The unit follows the rounded amount, so that 999.6 g reads "1 kg".
  return shown < 1000 ? `${shown} ${unit}` : `${toHundredths(amount / 1000)} ${largeUnit}`;
};

export const quantityText = ({ amount, unit }: Quantity): string =>
  `${amount} ${unit === 'pack' && amount > 1 ? 'packs' : unit}`;

export const needText = ({ g, ml, pcs, pack }: Need): string | null => {
  const parts = [
    g === null ? null : measureText(g, 'g', 'kg'),
    ml === null ? null : measureText(ml, 'ml', 'l'),
    pcs === null ? null : `${Math.ceil(pcs)} pcs`,
    pack === null ? null : quantityText({ amount: Math.ceil(pack), unit: 'pack' }),
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(' + ');
};

interface ShownAmount {
  need: Need;
  pack: Quantity | null;
}

// The amount with the packs to buy, for example "750 g (1 × 1 kg)".
export const amountText = ({ need, pack }: ShownAmount): string | null => {
  const amount = needText(need);
  const count = pack === null ? null : packsToBuy(need, pack);
  return amount === null || pack === null || count === null
    ? amount
    : `${amount} (${count} × ${quantityText(pack)})`;
};

// Both parts of a line, for example "20 g menu + 250 g extra". Null unless both have amounts.
export const partsText = (line: CountedLine): string | null => {
  const menu = needText(menuPartOf(line));
  const extra = line.extra === null ? null : needText(line.extra);
  return menu === null || extra === null ? null : `${menu} menu + ${extra} extra`;
};
