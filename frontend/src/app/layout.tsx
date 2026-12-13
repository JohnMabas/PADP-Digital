import type { Metadata } from 'next';
import { Source_Sans_3 } from 'next/font/google';
import './globals.css';
import { env } from '@/config/env';

const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: {
    default: `${env.appName} | Plateau Agricultural Development Programme`,
    template: `%s | ${env.appName}`,
  },
  description:
    'PADP Digital is a prototype platform for agricultural programme coordination, extension services, farmer records, and institutional reporting.',
  applicationName: env.appName,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={sourceSans.variable}>
      <body>
        <a href="#main-content" className="skip-link">Skip to main content</a>
        {children}
      </body>
    </html>
  );
}
