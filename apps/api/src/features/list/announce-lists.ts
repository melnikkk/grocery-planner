import type { AfterCommit } from '../../db/change-household';

export const announceLists = (afterCommit: AfterCommit, menuIds: ReadonlyArray<string>): void => {
  for (const menuId of menuIds) {
    afterCommit.publish({ topic: 'list', menuId });
  }
};
