'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { publicNavItems } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui';
import { BrandMark } from './BrandMark';

export function PublicHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="container-content">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/" className="no-underline" aria-label="PADP Digital home">
            <BrandMark />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {publicNavItems.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'rounded px-3 py-2 text-sm font-medium no-underline transition-colors',
                    active ? 'bg-brand-50 text-brand-800' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex">
            <Link href="/login" className="no-underline">
              <Button variant="primary" size="sm">Sign in</Button>
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-border bg-white text-ink md:hidden"
            aria-controls="mobile-nav"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div id="mobile-nav" className="border-t py-3 md:hidden">
            <nav aria-label="Mobile primary" className="flex flex-col gap-1">
              {publicNavItems.map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'rounded px-3 py-2 text-sm font-medium no-underline',
                      active ? 'bg-brand-50 text-brand-800' : 'text-ink-muted hover:bg-surface-muted',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link href="/login" onClick={() => setOpen(false)} className="mt-2 no-underline">
                <Button fullWidth size="sm">Sign in</Button>
              </Link>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
