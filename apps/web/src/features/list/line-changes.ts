import {
  groupKeyOf,
  listGroupSchema,
  lineStatusSchema,
  normalGroupOf,
  placedLine,
  type LineChange,
  type ListGroup,
  type ListLine,
  type LineStatus,
  type ProductLine,
} from '@grocery-planner/shared';
import { z } from 'zod';
import { targetOf } from './group-targets';

// The whole group of a move, so that it can be shown before it is saved.
const lineEditSchema = z.union([
  z.object({ status: lineStatusSchema }),
  z.object({ group: listGroupSchema }),
]);

export const sentEditSchema = z.object({ lineId: z.string(), edit: lineEditSchema });

export type LineEdit = z.infer<typeof lineEditSchema>;

export type SentEdit = z.infer<typeof sentEditSchema>;

export interface TrackedEdit extends SentEdit {
  // A refused change can never be saved, so it is not worth a retry.
  outcome: 'pending' | 'failed' | 'refused' | 'settled';
}

interface ChangedList {
  lines: Array<ListLine>;
  // What each line was meant to get, for the lines where saving it failed.
  unsaved: ReadonlyMap<string, ReadonlyArray<LineEdit>>;
  // The lines whose move was refused.
  refusedMoves: ReadonlySet<string>;
}

export const isAtHome = (line: ListLine): boolean => line.status === 'at_home';

export const isTaken = (line: ListLine): boolean => line.status === 'taken';

export const openCount = (lines: ReadonlyArray<ListLine>): number =>
  lines.filter((line) => line.status === 'open').length;

// The lines that can still turn out to be at home.
export const linesToCheck = (lines: ReadonlyArray<ListLine>): Array<ProductLine> =>
  lines.filter((line): line is ProductLine => line.kind === 'product' && !isTaken(line));

// A move goes first, because a taken line can no longer be moved.
const aspects = ['group', 'status'] as const;

export const aspectOf = (edit: LineEdit): (typeof aspects)[number] =>
  'status' in edit ? 'status' : 'group';

export const changeRequestOf = (edit: LineEdit): LineChange =>
  'status' in edit ? edit : { group: targetOf(edit.group) };

// A one-off item cannot be at home.
const withStatus = (line: ListLine, status: LineStatus): ListLine => {
  if (line.kind === 'product') {
    return { ...line, status };
  }
  return status === 'at_home' ? line : { ...line, status };
};

const withGroup = (line: ListLine, group: ListGroup): ListLine => ({
  ...line,
  ...placedLine(normalGroupOf(line), group),
});

const withEdit = (line: ListLine, edit: LineEdit): ListLine =>
  'status' in edit ? withStatus(line, edit.status) : withGroup(line, edit.group);

export const hasEdit = (line: ListLine, edit: LineEdit): boolean =>
  'status' in edit
    ? line.status === edit.status
    : groupKeyOf(line.group) === groupKeyOf(edit.group);

// The saved lines with the unsaved changes laid over them. The changes are in the order they
// were made, and the latest status and the latest move of a line replace the earlier ones.
export const withLineChanges = (
  lines: ReadonlyArray<ListLine>,
  changes: ReadonlyArray<TrackedEdit>,
): ChangedList => {
  const latest = new Map(
    changes.map((change) => [`${change.lineId} ${aspectOf(change.edit)}`, change]),
  );
  const unsaved = new Map<string, Array<LineEdit>>();
  const refusedMoves = new Set<string>();
  const shown = lines.map((line) => {
    const ofLine = aspects.flatMap((aspect) => latest.get(`${line.id} ${aspect}`) ?? []);
    // A request that timed out can still have been saved, which the saved line shows.
    // A taken line can no longer be moved, so offering to retry a move would lead nowhere.
    const missed = ofLine.filter(
      ({ edit }) => !hasEdit(line, edit) && !('group' in edit && isTaken(line)),
    );
    const failed = missed.filter(({ outcome }) => outcome === 'failed').map(({ edit }) => edit);
    if (failed.length > 0) {
      unsaved.set(line.id, failed);
    }
    if (missed.some(({ outcome, edit }) => outcome === 'refused' && 'group' in edit)) {
      refusedMoves.add(line.id);
    }
    return ofLine
      .filter(({ outcome }) => outcome === 'pending')
      .reduce((changed, { edit }) => withEdit(changed, edit), line);
  });
  return { lines: shown, unsaved, refusedMoves };
};

// Reopening a line merges the other open line of its product into it, or leaves neither, so
// both are replaced at once and the amount is never shown twice.
export const withSavedLine = (
  lines: ReadonlyArray<ListLine>,
  { lineId, edit }: SentEdit,
  saved: ListLine | null,
): Array<ListLine> => {
  const sent = lines.find(({ id }) => id === lineId);
  const reopened = 'status' in edit && edit.status === 'open';
  const isMerged = (line: ListLine): boolean =>
    reopened &&
    sent?.kind === 'product' &&
    line.kind === 'product' &&
    line.status === 'open' &&
    line.productId === sent.productId;
  return lines.flatMap((line) => {
    if (line.id === lineId) {
      return saved ?? [];
    }
    return isMerged(line) ? [] : line;
  });
};
