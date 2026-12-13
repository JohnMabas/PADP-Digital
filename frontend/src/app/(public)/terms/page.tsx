import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared';

export const metadata: Metadata = { title: 'Terms of Use' };

export default function TermsPage() {
  return (
    <div className="container-content py-10">
      <PageHeader title="Terms of Use" description="Placeholder terms page. Final terms must be reviewed and approved before production deployment." />
      <p className="mt-6 max-w-3xl text-sm leading-7 text-ink-muted">Phase 1 provides the route and consistent institutional layout. Approved terms content will be added later.</p>
    </div>
  );
}
