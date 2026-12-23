import { useEffect, useState } from 'react';
import { useLiveUpdates } from './use-live-updates';

const noticeDelayMs = 1_000;

export const LiveUpdates = () => {
  const { connected } = useLiveUpdates();
  const [overdue, setOverdue] = useState(false);

  useEffect(() => {
    const timer = connected
      ? undefined
      : setTimeout(() => {
          setOverdue(true);
        }, noticeDelayMs);
    return () => {
      clearTimeout(timer);
      setOverdue(false);
    };
  }, [connected]);

  return (
    <output aria-live="polite" className="block">
      {overdue && (
        <span className="block bg-muted px-4 py-1 text-center text-sm text-muted-foreground">
          Reconnecting…
        </span>
      )}
    </output>
  );
};
