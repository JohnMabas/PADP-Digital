import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge, Card, CardContent } from '@/components/ui';
import { AuthSessionNotice } from '@/components/shared';

export default function HomePage() {
  return (
    <div className="container-content py-12">
      <Badge tone="brand">Phase 1 frontend foundation</Badge>
      <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        PADP Digital frontend foundation
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-muted">
        This Phase 1 build establishes the design system, reusable UI components, responsive layout shell,
        API/session foundation, and quality checks. Public homepage and feature modules will be implemented in
        approved later phases.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded bg-brand-700 px-4 text-sm font-medium text-white no-underline hover:bg-brand-800"
        >
          Go to sign in
          <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex h-10 items-center rounded border border-border-strong bg-white px-4 text-sm font-medium text-ink no-underline hover:bg-surface-muted"
        >
          Open dashboard shell
        </Link>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {[
          { title: 'Design system', text: 'Tokens, typography, and reusable UI primitives for institutional use.' },
          { title: 'API foundation', text: 'Central typed API client with timeout, error handling, and credentialed requests.' },
          { title: 'Session-aware UI', text: 'Auth context handles loading, authenticated, unauthenticated, and error states.' },
        ].map((item) => (
          <Card key={item.title}>
            <CardContent className="py-5">
              <h2 className="text-base font-semibold text-ink">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{item.text}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-8 max-w-2xl">
        <h2 className="text-sm font-semibold text-ink">Session status (foundation check)</h2>
        <p className="mt-1 mb-3 text-sm text-ink-muted">
          Checks <code className="rounded bg-surface-muted px-1 py-0.5">/auth/me</code> using the configured API base URL.
        </p>
        <AuthSessionNotice />
      </div>
    </div>
  );
}
