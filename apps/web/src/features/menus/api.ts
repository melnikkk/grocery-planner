import {
  menuDishSchema,
  menuSchema,
  menuSummarySchema,
  type DishInput,
  type Menu,
  type MenuDish,
  type MenuInput,
  type MenuSummary,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

const portionsTimeoutMs = 5_000;

const menuPath = (menuId: string): string => `/menus/${encodeURIComponent(menuId)}`;

const dishPath = (menuId: string, dishId: string): string =>
  `${menuPath(menuId)}/dishes/${encodeURIComponent(dishId)}`;

export const fetchMenus = (signal: AbortSignal): Promise<Array<MenuSummary>> =>
  apiRequest({ path: '/menus', schema: z.array(menuSummarySchema), signal });

export const fetchMenu = (id: string, signal: AbortSignal): Promise<Menu> =>
  apiRequest({ path: menuPath(id), schema: menuSchema, signal });

export const addMenu = (body: MenuInput): Promise<Menu> =>
  apiRequest({ path: '/menus', method: 'POST', body, schema: menuSchema });

export const deleteMenu = (id: string): Promise<void> =>
  apiRequest({ path: menuPath(id), method: 'DELETE', schema: z.void() });

export const addDish = (menuId: string, body: DishInput): Promise<MenuDish> =>
  apiRequest({
    path: `${menuPath(menuId)}/dishes`,
    method: 'POST',
    body,
    schema: menuDishSchema,
  });

export const changeDishPortions = (
  menuId: string,
  dishId: string,
  portions: number,
): Promise<MenuDish> =>
  apiRequest({
    path: dishPath(menuId, dishId),
    method: 'PATCH',
    body: { portions },
    schema: menuDishSchema,
    timeoutMs: portionsTimeoutMs,
  });

export const removeDish = (menuId: string, dishId: string): Promise<void> =>
  apiRequest({ path: dishPath(menuId, dishId), method: 'DELETE', schema: z.void() });
