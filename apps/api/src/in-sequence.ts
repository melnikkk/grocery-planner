export const inSequence = <Item>(
  items: ReadonlyArray<Item>,
  step: (item: Item) => Promise<void>,
): Promise<void> =>
  items.reduce<Promise<void>>(
    (previous, item) => previous.then(() => step(item)),
    Promise.resolve(),
  );
