import { DomainError } from '../../platform/domain-error';
import type { LineRow } from './line-amounts';

export const isProductLine = (row: LineRow): row is LineRow & { productId: string } =>
  row.productId !== null;

export const assertProductLine = (row: LineRow): void => {
  if (!isProductLine(row)) {
    throw new DomainError('conflict', 'NOT_A_PRODUCT_LINE', 'This line is a one-off item');
  }
};

export const assertOpen = ({ status }: LineRow): void => {
  if (status !== 'open') {
    throw new DomainError('conflict', 'LINE_NOT_OPEN', 'Untick or put back this line first');
  }
};
