import { Button } from '@/shared/ui/button';

interface UnreachableScreenProps {
  onRetry: () => void;
}

export const UnreachableScreen = ({ onRetry }: UnreachableScreenProps) => (
  <main role="alert" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
    <h1 className="text-2xl font-semibold text-destructive">Cannot reach the server</h1>
    <p className="text-muted-foreground">
      Check your connection and try again. You have not been signed out.
    </p>
    <Button onClick={onRetry}>Try again</Button>
  </main>
);
