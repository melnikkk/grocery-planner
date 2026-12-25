import { SaveRetry } from '@/shared/ui/save-retry';
import type { LineEdit } from '../line-changes';

interface LineSaveRetryProps {
  label: string;
  edits: ReadonlyArray<LineEdit>;
  save: (edit: LineEdit) => void;
}

export const LineSaveRetry = ({ label, edits, save }: LineSaveRetryProps) => (
  <SaveRetry
    label={`Try again to save ${label}`}
    message={`${label} was not saved`}
    onRetry={() => {
      edits.forEach(save);
    }}
  />
);
