import { createContext, useContext } from 'react';
import type { MeResponse } from '@grocery-planner/shared';

export interface SessionValue {
  me: MeResponse;
  signOut: () => Promise<void>;
}

export const SessionContext = createContext<SessionValue | undefined>(undefined);

export const useSession = (): SessionValue => {
  const value = useContext(SessionContext);
  if (value === undefined) {
    throw new Error('useSession must be used inside SessionGate');
  }
  return value;
};
