'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui';
import { StatusBlock } from '@/components/shared';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('Application error:', error.message);
  }, [error]);

  return (
    <main className="container-content py-16">
      <StatusBlock
        variant="error"
        title="An unexpected error occurred"
        message="The application could not complete this request. Please try again. If the problem continues, contact support."
      />
      <div className="mt-4">
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
