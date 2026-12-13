import { AuthProvider } from '@/providers';

export default function DashboardRouteGroupLayout({ children }: { children: React.ReactNode }) {
  // AuthProvider supplies session-aware client state for Phase 1 foundation.
  // Full server-side route protection/role routing is completed in Phase 4.
  return <AuthProvider>{children}</AuthProvider>;
}
