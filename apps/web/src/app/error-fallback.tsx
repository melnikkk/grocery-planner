import { Button } from '@/shared/ui/button';

const reloadPage = (): void => {
  window.location.reload();
};

export const ErrorFallback = () => (
  <main role="alert" className="mx-auto flex min-h-dvh max-w-xl flex-col items-start gap-4 p-6">
    <h1 className="text-2xl font-semibold text-destructive">Something went wrong</h1>
    <p className="text-muted-foreground">
      The app hit an unexpected problem. Reloading usually fixes it.
    </p>
    <Button onClick={reloadPage}>Reload</Button>
  </main>
);
