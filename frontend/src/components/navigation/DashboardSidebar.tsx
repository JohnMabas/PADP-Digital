'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Users, Sprout, ClipboardList, BarChart3, Bell, Headset, UserCircle, Building2, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandMark } from '@/components/layout/BrandMark';

const iconMap = {
  overview: LayoutDashboard,
  farmers: Users,
  extension: Sprout,
  programmes: ClipboardList,
  reports: BarChart3,
  notifications: Bell,
  care: Headset,
  profile: UserCircle,
  admin: Building2,
};

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: keyof typeof iconMap;
}

export const defaultDashboardNav: DashboardNavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: 'overview' },
  { label: 'Farmers', href: '/farmers', icon: 'farmers' },
  { label: 'Extension', href: '/extension', icon: 'extension' },
  { label: 'Programmes', href: '/programmes', icon: 'programmes' },
  { label: 'Reports', href: '/reports', icon: 'reports' },
  { label: 'Notifications', href: '/notifications', icon: 'notifications' },
  { label: 'Customer Care', href: '/customer-care', icon: 'care' },
  { label: 'Profile', href: '/profile', icon: 'profile' },
];

export function DashboardSidebar({
  items = defaultDashboardNav,
  mobileOpen = false,
  onMobileClose,
}: {
  items?: DashboardNavItem[];
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const pathname = usePathname();

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b px-4">
        <Link href="/dashboard" className="no-underline" onClick={onMobileClose}>
          <BrandMark compact />
        </Link>
        {onMobileClose && (
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-border text-ink-muted lg:hidden"
            onClick={onMobileClose}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = iconMap[item.icon];
            const active = item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onMobileClose}
                  className={cn(
                    'flex items-center gap-3 rounded px-3 py-2 text-sm font-medium no-underline',
                    active ? 'bg-brand-50 text-brand-800' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t px-4 py-4 text-xs text-ink-muted">
        <p className="font-medium text-ink">Prototype access</p>
        <p className="mt-1 leading-5">Menus are shown for layout foundation. Backend permissions control actual access.</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r bg-white lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Dashboard navigation">
          <button className="absolute inset-0 bg-ink/30" aria-label="Close navigation overlay" onClick={onMobileClose} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r bg-white shadow-lg">{content}</div>
        </div>
      )}
    </>
  );
}
