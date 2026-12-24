import { Button } from '@/shared/ui/button';

interface SaveRetryProps {
  label: string;
  onRetry: () => void;
}

export const SaveRetry = ({ label, onRetry }: SaveRetryProps) => (
  <div className="flex flex-wrap items-center gap-3">
    <p role="alert">Not saved</p>
    <Button type="button" variant="outline" aria-label={label} onClick={onRetry}>
      Try again
    </Button>
  </div>
);
