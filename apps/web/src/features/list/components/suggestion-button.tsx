import { Button } from '@/shared/ui/button';
import { SpokenPause } from '@/shared/ui/spoken-pause';

interface SuggestionButtonProps {
  title: string;
  detail: string;
  // The button is not disabled, which would take the focus from it.
  saving: boolean;
  onClick: () => void;
}

export const SuggestionButton = ({ title, detail, saving, onClick }: SuggestionButtonProps) => (
  <Button
    type="button"
    variant="outline"
    className="h-auto min-h-11 w-full min-w-0 shrink flex-col items-start gap-0 py-1 text-left whitespace-normal"
    aria-disabled={saving}
    onClick={onClick}
  >
    <span className="w-full min-w-0 break-words">{title}</span>
    <SpokenPause />
    <span className="w-full min-w-0 font-normal break-words text-muted-foreground">{detail}</span>
  </Button>
);
