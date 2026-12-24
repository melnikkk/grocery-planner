import { useState, type ReactNode } from 'react';

interface Announcer {
  announce: (message: string) => void;
  liveRegion: ReactNode;
}

export const useAnnouncer = (): Announcer => {
  const [message, announce] = useState('');
  return { announce, liveRegion: <output className="sr-only">{message}</output> };
};
