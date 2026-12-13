import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <div className="container-content py-10">
      <PageHeader title="Privacy Policy" description="Placeholder policy page. Final policy text must be reviewed and approved by PADP/legal stakeholders before production." />
      <p className="mt-6 max-w-3xl text-sm leading-7 text-ink-muted">Phase 1 establishes the page route and layout foundation only. Approved policy content will be added in a later phase.</p>
    </div>
  );
}
