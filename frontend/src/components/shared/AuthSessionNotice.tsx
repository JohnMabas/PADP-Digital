'use client';

import { useAuth } from '@/providers';
import { Alert, Button, Spinner } from '@/components/ui';

export function AuthSessionNotice() {
  let status: 'loading' | 'authenticated' | 'unauthenticated' = 'unauthenticated';
  let user: { fullName?: string; role?: string } | null = null;
  let error: string | null = null;
  let refresh: () => Promise<void> = async () => undefined;
  try {
    const auth = useAuth();
    status = auth.status;
    user = auth.user;
    error = auth.error;
    refresh = auth.refresh;
  } catch {
    // Render safe unauthenticated fallback when provider is not mounted.
  }

  if (status === 'loading') {
    return <Spinner label="Checking session..." />;
  }

  if (error) {
    return (
      <Alert tone="warning" title="Session check unavailable">
        <p>{error}</p>
        <div className="mt-3">
          <Button size="sm" variant="outline" onClick={() => void refresh()}>Try again</Button>
        </div>
      </Alert>
    );
  }

  if (status === 'authenticated' && user) {
    return (
      <Alert tone="success" title="Session active">
        Signed in as <span className="font-medium">{user.fullName}</span> ({user.role}).
      </Alert>
    );
  }

  return (
    <Alert tone="info" title="Not signed in">
      No active session was found. Use the sign-in page when authentication is enabled.
    </Alert>
  );
}
