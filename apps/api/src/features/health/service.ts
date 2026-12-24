import type { Database } from '../../db/client';

const healthQueryTimeoutMs = 2_000;

export const checkDatabase = async (database: Database): Promise<void> => {
  const deadline = AbortSignal.timeout(healthQueryTimeoutMs);
  await Promise.race([
    database.$client.query('select 1'),
    new Promise<never>((_resolve, reject) => {
      deadline.addEventListener('abort', () => reject(deadline.reason));
    }),
  ]);
};
