import {
  listLineSchema,
  type ItemSave,
  type OneOffInput,
  type LineChange,
  type ListLine,
  type ProductExtraInput,
  type ProductExtrasInput,
  type Quantity,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

const lineChangeTimeoutMs = 5_000;

const listPath = (menuId: string): string => `/menus/${encodeURIComponent(menuId)}/list`;

const linePath = (lineId: string): string => `/list-items/${encodeURIComponent(lineId)}`;

export const fetchList = (menuId: string, signal: AbortSignal): Promise<Array<ListLine>> =>
  apiRequest({ path: listPath(menuId), schema: z.array(listLineSchema), signal });

export const addListItem = (
  menuId: string,
  body: OneOffInput | ProductExtraInput,
): Promise<ListLine> =>
  apiRequest({ path: `${listPath(menuId)}/items`, method: 'POST', body, schema: listLineSchema });

// Leaves out the products that are already on the list.
export const addMissingProducts = (menuId: string, body: ProductExtrasInput): Promise<void> =>
  apiRequest({ path: `${listPath(menuId)}/extras`, method: 'POST', body, schema: z.void() });

// Creates the product, or uses the one of that name, and adds it as an extra.
export const addAsProduct = (menuId: string, body: OneOffInput): Promise<ListLine> =>
  apiRequest({
    path: `${listPath(menuId)}/products`,
    method: 'POST',
    body,
    schema: listLineSchema,
  });

interface OneOffUpdate {
  id: string;
  input: OneOffInput;
}

export const updateOneOff = ({ id, input }: OneOffUpdate): Promise<ListLine> =>
  apiRequest({ path: linePath(id), method: 'PUT', body: input, schema: listLineSchema });

export const deleteOneOff = (id: string): Promise<void> =>
  apiRequest({ path: linePath(id), method: 'DELETE', schema: z.void() });

export const changeLineAmount = (id: string, quantity: Quantity | null): Promise<ListLine> =>
  apiRequest({ path: linePath(id), method: 'PATCH', body: { quantity }, schema: listLineSchema });

// For the changes shown before they are saved, which must not stay unconfirmed for long.
// Null means that the line is gone: it was reopened and nothing needs it.
export const changeLine = (id: string, change: LineChange): Promise<ListLine | null> =>
  apiRequest({
    path: linePath(id),
    method: 'PATCH',
    body: change,
    schema: listLineSchema.nullable(),
    timeoutMs: lineChangeTimeoutMs,
  });

// Null means that the line is gone: it held nothing but the extra.
export const changeLineExtra = (
  id: string,
  extra: { quantity: Quantity | null } | null,
): Promise<ListLine | null> =>
  apiRequest({
    path: linePath(id),
    method: 'PATCH',
    body: { extra },
    schema: listLineSchema.nullable(),
  });

export const saveToProducts = (id: string, body: ItemSave): Promise<ListLine> =>
  apiRequest({ path: `${linePath(id)}/product`, method: 'POST', body, schema: listLineSchema });
