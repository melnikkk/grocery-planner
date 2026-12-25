import { Button } from '@/shared/ui/button';

interface SaveRetryProps {
  label: string;
  message?: string;
  onRetry: () => void;
}

export const SaveRetry = ({ label, message = 'Not saved', onRetry }: SaveRetryProps) => (
  <div className="flex flex-wrap items-center gap-3">
    <p role="alert" className="min-w-0 break-words">
      {message}
    </p>
    <Button type="button" variant="outline" aria-label={label} onClick={onRetry}>
      Try again
    </Button>
  </div>
);
