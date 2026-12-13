'use client';

import { Menu, LogOut } from 'lucide-react';
import { Button } from '@/components/ui';
import type { AuthUser } from '@/types';

export function DashboardHeader({
  user,
  onMenuClick,
  onSignOut,
  signingOut = false,
  title = 'Dashboard',
}: {
  user: AuthUser | null;
  onMenuClick?: () => void;
  onSignOut?: () => void;
  signingOut?: boolean;
  title?: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-border bg-white text-ink lg:hidden"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <p className="text-sm font-semibold text-ink">{title}</p>
            <p className="text-xs text-ink-muted">PADP Digital platform workspace</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-ink">{user?.fullName ?? 'Signed-in user'}</p>
            <p className="text-xs text-ink-muted">{user?.role ?? 'Session active'}</p>
          </div>
          {onSignOut && (
            <Button variant="outline" size="sm" onClick={onSignOut} loading={signingOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
