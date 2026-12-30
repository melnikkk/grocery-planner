import {
  countedNeed,
  needText,
  noAmounts,
  partsText,
  withAddedExtra,
  type ListLine,
  type ProductLine,
  type Quantity,
} from '@grocery-planner/shared';

export const linesOfProduct = (
  lines: ReadonlyArray<ListLine>,
  productId: string,
): Array<ProductLine> =>
  lines.filter(
    (line): line is ProductLine => line.kind === 'product' && line.productId === productId,
  );

export const listedProductIds = (lines: ReadonlyArray<ListLine>): ReadonlySet<string> =>
  new Set(lines.flatMap((line) => (line.kind === 'product' ? line.productId : [])));

const statusSuffixes: Record<ProductLine['status'], string> = {
  open: '',
  taken: ', taken',
  at_home: ', at home',
};

const amountsText = (line: ProductLine): string => {
  const total = needText(countedNeed(line));
  if (total === null) {
    return 'no amount';
  }
  if (line.extra !== null) {
    return partsText(line) ?? (line.isNeeded ? total : `${total} extra`);
  }
  return line.isNeeded ? `${total} for the menu` : `${total}, no longer needed`;
};

export const listedText = (lines: ReadonlyArray<ProductLine>): string =>
  `On the list: ${lines.map((line) => amountsText(line) + statusSuffixes[line.status]).join('; ')}`;

// An open line as it will be. What it covers only matters once it is taken or at home.
export const withMoreExtra = (quantity: Quantity, line: ProductLine): ProductLine =>
  withAddedExtra(quantity, [{ ...line, covered: noAmounts }]).changed[0] ?? line;
