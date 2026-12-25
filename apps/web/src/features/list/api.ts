import { listLineSchema, type ListLine } from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

export const fetchList = (menuId: string, signal: AbortSignal): Promise<Array<ListLine>> =>
  apiRequest({
    path: `/menus/${encodeURIComponent(menuId)}/list`,
    schema: z.array(listLineSchema),
    signal,
  });
