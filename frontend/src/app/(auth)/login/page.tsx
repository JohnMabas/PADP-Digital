import type { Metadata } from 'next';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';
import { env } from '@/config/env';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  // Phase 1: show the entry point only. Full Google OAuth flow is Phase 4.
  const googleAuthUrl = `${env.apiBaseUrl}/auth/google`;

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardHeader>
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-50 text-brand-700 border border-brand-100">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle className="mt-4">Sign in to PADP Digital</CardTitle>
          <CardDescription>
            Access is for authorised PADP staff and registered platform users. Authentication is handled by the backend.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert tone="info" title="Phase 1 foundation">
            The sign-in screen is prepared, but the full Google OAuth workflow and role-based post-login routing will be completed in Phase 4.
          </Alert>

          <a
            href={googleAuthUrl}
            className="inline-flex h-10 w-full items-center justify-center rounded border border-border-strong bg-white px-4 text-sm font-medium text-ink no-underline hover:bg-surface-muted"
          >
            Continue with Google (backend OAuth endpoint)
          </a>

          <p className="text-xs leading-5 text-ink-muted">
            By continuing, you agree to use the platform responsibly. See{' '}
            <Link href="/privacy" className="text-brand-700">Privacy Policy</Link> and{' '}
            <Link href="/terms" className="text-brand-700">Terms of Use</Link>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
