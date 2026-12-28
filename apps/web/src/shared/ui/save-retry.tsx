import { Button } from '@/shared/ui/button';
import { ErrorMessage } from './error-message';

interface SaveRetryProps {
  label: string;
  message?: string;
  onRetry: () => void;
}

export const SaveRetry = ({ label, message = 'Not saved', onRetry }: SaveRetryProps) => (
  <div className="flex flex-wrap items-center gap-3">
    <ErrorMessage>{message}</ErrorMessage>
    <Button type="button" variant="outline" aria-label={label} onClick={onRetry}>
      Try again
    </Button>
  </div>
);
