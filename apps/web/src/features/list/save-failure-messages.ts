export const saveFailureMessages = {
  NOT_FOUND: 'Not saved. This was deleted.',
  STORE_NOT_FOUND: 'Not saved. This store was deleted.',
  LINE_NOT_OPEN: 'Not saved. Untick or put back this line first.',
  PRODUCT_NOT_FOUND: 'Not saved. This product was deleted.',
  NO_EXTRA: 'Not saved. The extra was already removed.',
  NOT_NEEDED_BY_MENU: 'Not saved. The menu no longer needs this.',
  NOT_A_ONE_OFF: 'Not saved. This is in Products now.',
};

export const severalFailureMessages = {
  ...saveFailureMessages,
  PRODUCT_NOT_FOUND: 'Not saved. One of these products was deleted. Try again.',
};

export const usualStoreFailureMessages = {
  NOT_FOUND: 'Not saved. This product was deleted.',
  STORE_NOT_FOUND: 'Not saved. This store was deleted.',
};

export const deleteFailureMessages = {
  NOT_FOUND: 'This item was already deleted.',
};
