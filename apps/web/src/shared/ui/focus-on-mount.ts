// A ref for an element that replaces the control that had the focus.
export const focusOnMount = (element: HTMLElement | null): void => {
  element?.focus();
};
