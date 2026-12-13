import type { Metadata } from 'next';
import { PageHeader, StatusBlock } from '@/components/shared';

export const metadata: Metadata = { title: 'Information Centre' };

export default function InformationPage() {
  return (
    <div className="container-content py-10">
      <PageHeader
        eyebrow="Public information"
        title="Agricultural Information Centre"
        description="Advisories and agricultural information content will be published here in a later phase."
      />
      <div className="mt-6">
        <StatusBlock
          variant="not-found"
          title="Content module pending"
          message="This page is a placeholder foundation. No advisory content is fabricated in Phase 1."
        />
      </div>
    </div>
  );
}
