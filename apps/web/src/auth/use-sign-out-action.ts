import { useState } from 'react';

export const useSignOutAction = (signOut: () => Promise<void>) => {
  const [failed, setFailed] = useState(false);
  const run = (): void => {
    setFailed(false);
    signOut().catch(() => {
      setFailed(true);
    });
  };
  return { run, failed };
};
