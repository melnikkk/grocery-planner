import { inSequence } from '../../src/platform/in-sequence';

export const collectInSequence = async <Result>(
  count: number,
  step: (index: number) => Promise<Result>,
): Promise<Array<Result>> => {
  const results: Array<Result> = [];
  await inSequence(
    Array.from({ length: count }, (_, index) => index),
    async (index) => {
      results.push(await step(index));
    },
  );
  return results;
};
