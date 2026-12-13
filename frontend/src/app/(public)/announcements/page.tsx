import type { Metadata } from 'next';
import { PageHeader, StatusBlock } from '@/components/shared';

export const metadata: Metadata = { title: 'Announcements' };

export default function AnnouncementsPage() {
  return (
    <div className="container-content py-10">
      <PageHeader
        eyebrow="Public information"
        title="Announcements"
        description="Official programme announcements will appear here after the announcements module is implemented."
      />
      <div className="mt-6">
        <StatusBlock
          variant="not-found"
          title="Module not implemented yet"
          message="Announcements listing and detail pages are planned for a later frontend phase. This placeholder is intentional."
        />
      </div>
    </div>
  );
}
