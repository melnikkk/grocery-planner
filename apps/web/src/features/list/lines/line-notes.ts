import {
  hasManualAmount,
  partsText,
  type ListLine,
  type ProductLine,
} from '@grocery-planner/shared';
import { calculatedText } from '../calculated-text';
import { groupTitle } from '../group-targets';

const editedText = (line: ProductLine): string => {
  const calculated = calculatedText(line);
  return calculated === null ? 'Edited' : `Edited · the menu needs ${calculated}`;
};

const productNotes = (line: ProductLine): Array<string | null> => [
  partsText(line),
  line.brandNote,
  hasManualAmount(line) ? editedText(line) : null,
  !line.isNeeded && line.extra === null ? 'No longer needed' : null,
];

// What a line says below its amount, in the order it is shown.
export const lineNotes = (line: ListLine): Array<string> =>
  [
    ...(line.kind === 'product' ? productNotes(line) : []),
    line.movedFrom === null ? null : `Moved from ${groupTitle(line.movedFrom)}`,
  ].filter((note) => note !== null);
