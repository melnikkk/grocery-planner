import { lineStatusSchema, type LineStatus, type ListLine } from '@grocery-planner/shared';
import { z } from 'zod';

export const statusChangeSchema = z.object({ lineId: z.string(), status: lineStatusSchema });

export type StatusChange = z.infer<typeof statusChangeSchema>;

export interface SentStatusChange extends StatusChange {
  outcome: 'pending' | 'failed' | 'settled';
}

interface ChangedList {
  lines: Array<ListLine>;
  // The status each line was meant to get, for the lines where saving it failed.
  unsaved: ReadonlyMap<string, LineStatus>;
}

export const isAtHome = (line: ListLine): boolean => line.status === 'at_home';

export const isTaken = (line: ListLine): boolean => line.status === 'taken';

// An extra cannot be at home.
const withStatus = (line: ListLine, status: LineStatus): ListLine => {
  if (line.kind === 'menu') {
    return { ...line, status };
  }
  return status === 'at_home' ? line : { ...line, status };
};

// The saved lines with the unsaved changes laid over them. The changes are in the order they
// were made, and the latest one of a line replaces the earlier ones.
export const withStatusChanges = (
  lines: ReadonlyArray<ListLine>,
  changes: ReadonlyArray<SentStatusChange>,
): ChangedList => {
  const latest = new Map(changes.map((change) => [change.lineId, change]));
  const unsaved = new Map<string, LineStatus>();
  const shown = lines.map((line) => {
    const change = latest.get(line.id);
    if (change === undefined) {
      return line;
    }
    if (change.outcome === 'pending') {
      return withStatus(line, change.status);
    }
    // A request that timed out can still have been saved, which the saved line shows.
    if (change.outcome === 'failed' && change.status !== line.status) {
      unsaved.set(line.id, change.status);
    }
    return line;
  });
  return { lines: shown, unsaved };
};
