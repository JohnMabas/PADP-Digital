import type { Metadata } from 'next';
import { PageHeader, StatusBlock } from '@/components/shared';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <div className="container-content py-10">
      <PageHeader
        eyebrow="Public information"
        title="About"
        description="This page is reserved for a later phase."
      />
      <div className="mt-6">
        <StatusBlock
          variant="not-found"
          title="Not implemented in Phase 1"
          message="The full About page is intentionally deferred to a later approved frontend phase."
        />
      </div>
    </div>
  );
}
