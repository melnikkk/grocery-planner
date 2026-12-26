import {
  listLineSchema,
  type OneOffInput,
  type LineChange,
  type ListLine,
  type Quantity,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

const lineChangeTimeoutMs = 5_000;

const listPath = (menuId: string): string => `/menus/${encodeURIComponent(menuId)}/list`;

const linePath = (lineId: string): string => `/list-items/${encodeURIComponent(lineId)}`;

export const fetchList = (menuId: string, signal: AbortSignal): Promise<Array<ListLine>> =>
  apiRequest({ path: listPath(menuId), schema: z.array(listLineSchema), signal });

export const addExtra = (menuId: string, body: OneOffInput): Promise<ListLine> =>
  apiRequest({ path: `${listPath(menuId)}/items`, method: 'POST', body, schema: listLineSchema });

interface ExtraUpdate {
  id: string;
  input: OneOffInput;
}

export const updateExtra = ({ id, input }: ExtraUpdate): Promise<ListLine> =>
  apiRequest({ path: linePath(id), method: 'PUT', body: input, schema: listLineSchema });

export const deleteExtra = (id: string): Promise<void> =>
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
