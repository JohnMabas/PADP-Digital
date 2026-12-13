import { PublicFooter, PublicHeader } from '@/components/layout';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main id="main-content" className="flex-1 bg-surface-muted/30">
        <div className="container-content py-10 sm:py-14">{children}</div>
      </main>
      <PublicFooter />
    </div>
  );
}
