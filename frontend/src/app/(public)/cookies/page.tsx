import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared';

export const metadata: Metadata = { title: 'Cookie Policy' };

export default function CookiesPage() {
  return (
    <div className="container-content py-10">
      <PageHeader title="Cookie Policy" description="Placeholder policy page. Cookie categories and consent wording require approved legal/institutional content before production." />
      <p className="mt-6 max-w-3xl text-sm leading-7 text-ink-muted">Phase 1 includes the route and layout foundation. Cookie consent management UI is planned for a later phase.</p>
    </div>
  );
}
