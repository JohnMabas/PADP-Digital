import Link from 'next/link';
import { PublicFooter, PublicHeader } from '@/components/layout';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main id="main-content" className="flex flex-1 items-center">
        <div className="container-content py-16">
          <p className="text-sm font-semibold text-brand-700">404</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink">Page not found</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-muted">
            The page you requested does not exist or has not been implemented in this phase.
          </p>
          <div className="mt-5">
            <Link href="/" className="no-underline"><Button>Go to home</Button></Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
