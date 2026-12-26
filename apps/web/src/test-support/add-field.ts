import { act, fireEvent, screen, within } from '@testing-library/react';
import { settle } from './list-server';

export const addField = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Add to the list' });

export const typeName = (value: string): void => {
  fireEvent.change(addField(), { target: { value } });
};

// What Enter in the field does.
export const pressEnter = async (): Promise<void> => {
  await act(async () => void fireEvent.submit(addField()));
  await settle();
};

export const click = async (name: string | RegExp): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name }));
  await settle();
};

export const suggestionNames = (): Array<string | null> =>
  within(screen.getByRole('group', { name: 'Suggestions' }))
    .queryAllByRole('button')
    .map((button) => button.textContent);

export const announced = (): string | null => screen.getByRole('status').textContent;
