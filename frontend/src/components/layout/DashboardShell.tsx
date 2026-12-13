'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DashboardHeader, DashboardSidebar } from '@/components/navigation';
import type { AuthUser } from '@/types';
import { endpoints } from '@/lib/api';
import { env } from '@/config/env';

export function DashboardShell({
  children,
  user,
  title,
}: {
  children: React.ReactNode;
  user: AuthUser | null;
  title?: string;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch(`${env.apiBaseUrl}${endpoints.auth.logout}`, {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
    } catch {
      // Even if network fails, clear local UI state by routing to login.
    } finally {
      setSigningOut(false);
      router.push('/login');
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen bg-[#fbfcfa] lg:flex">
      <DashboardSidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className="min-w-0 flex-1">
        <DashboardHeader
          title={title}
          user={user}
          onMenuClick={() => setMobileOpen(true)}
          onSignOut={handleSignOut}
          signingOut={signingOut}
        />
        <main id="main-content" className="px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
