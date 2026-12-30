import { readFromDevice, saveOnDevice } from '@/shared/device-storage';

const key = 'last-list-menu';

export const readLastListMenu = (): string | null => readFromDevice(key);

export const writeLastListMenu = (menuId: string): void => {
  saveOnDevice(key, menuId);
};
