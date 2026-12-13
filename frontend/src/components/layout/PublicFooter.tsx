import Link from 'next/link';
import { BrandMark } from './BrandMark';

const links = [
  { label: 'About', href: '/about' },
  { label: 'Announcements', href: '/announcements' },
  { label: 'Information Centre', href: '/information' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Cookie Policy', href: '/cookies' },
  { label: 'Terms of Use', href: '/terms' },
] as const;

export function PublicFooter() {
  return (
    <footer className="border-t bg-surface-muted/60">
      <div className="container-content py-10">
        <div className="grid gap-8 md:grid-cols-[1.5fr_1fr]">
          <div>
            <BrandMark />
            <p className="mt-4 max-w-xl text-sm leading-6 text-ink-muted">
              PADP Digital is a prototype platform for agricultural programme coordination, extension services,
              farmer records, and institutional reporting. It is not an officially adopted PADP government system
              unless formally validated and authorised.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">Platform</h2>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-ink-muted no-underline hover:text-brand-700 hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t pt-4 text-xs text-ink-muted">
          <p>© {new Date().getFullYear()} PADP Digital. Prototype platform for authorised use and stakeholder review.</p>
        </div>
      </div>
    </footer>
  );
}
