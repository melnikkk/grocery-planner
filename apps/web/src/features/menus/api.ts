import {
  menuDishSchema,
  menuOverviewSchema,
  menuSchema,
  type DishChange,
  type DishInput,
  type Menu,
  type MenuCopy,
  type MenuDish,
  type MenuInput,
  type MenuOverview,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';

const dishChangeTimeoutMs = 5_000;

const menuPath = (menuId: string): string => `/menus/${encodeURIComponent(menuId)}`;

const dishPath = (menuId: string, dishId: string): string =>
  `${menuPath(menuId)}/dishes/${encodeURIComponent(dishId)}`;

export const fetchMenus = (signal: AbortSignal): Promise<Array<MenuOverview>> =>
  apiRequest({ path: '/menus', schema: z.array(menuOverviewSchema), signal });

export const fetchMenu = (id: string, signal: AbortSignal): Promise<Menu> =>
  apiRequest({ path: menuPath(id), schema: menuSchema, signal });

export const addMenu = (body: MenuInput): Promise<Menu> =>
  apiRequest({ path: '/menus', method: 'POST', body, schema: menuSchema });

export const copyMenu = (id: string, body: MenuCopy): Promise<Menu> =>
  apiRequest({ path: `${menuPath(id)}/copy`, method: 'POST', body, schema: menuSchema });

interface MenuUpdate {
  id: string;
  input: MenuInput;
}

export const updateMenu = ({ id, input }: MenuUpdate): Promise<Menu> =>
  apiRequest({ path: menuPath(id), method: 'PUT', body: input, schema: menuSchema });

export const deleteMenu = (id: string): Promise<void> =>
  apiRequest({ path: menuPath(id), method: 'DELETE', schema: z.void() });

export const addDish = (menuId: string, body: DishInput): Promise<MenuDish> =>
  apiRequest({
    path: `${menuPath(menuId)}/dishes`,
    method: 'POST',
    body,
    schema: menuDishSchema,
  });

export const changeDish = (menuId: string, dishId: string, body: DishChange): Promise<MenuDish> =>
  apiRequest({
    path: dishPath(menuId, dishId),
    method: 'PATCH',
    body,
    schema: menuDishSchema,
    timeoutMs: dishChangeTimeoutMs,
  });

export const removeDish = (menuId: string, dishId: string): Promise<void> =>
  apiRequest({ path: dishPath(menuId, dishId), method: 'DELETE', schema: z.void() });
