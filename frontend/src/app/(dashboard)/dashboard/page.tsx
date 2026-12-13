'use client';

import { DashboardShell } from '@/components/layout/DashboardShell';
import { PageHeader, StatusBlock } from '@/components/shared';
import { Card, CardContent, CardHeader, CardTitle, EmptyState } from '@/components/ui';
import { useAuth } from '@/providers';

export default function DashboardPage() {
  const { user, status, error } = useAuth();

  return (
    <DashboardShell user={user} title="Overview">
      <PageHeader
        eyebrow="Workspace"
        title="Dashboard foundation"
        description="This is a Phase 1 layout foundation. Role-specific dashboards, live metrics, and protected data workflows are implemented in later phases."
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Session state</CardTitle></CardHeader>
          <CardContent className="text-sm text-ink-muted">
            <p><span className="font-medium text-ink">Status:</span> {status}</p>
            <p className="mt-2"><span className="font-medium text-ink">User:</span> {user?.fullName ?? 'None'}</p>
            <p className="mt-2"><span className="font-medium text-ink">Role (from backend):</span> {user?.role ?? 'Not available'}</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Next modules</CardTitle></CardHeader>
          <CardContent>
            <EmptyState
              title="No operational modules loaded in Phase 1"
              description="Farmer registry, extension services, programmes, notifications, customer care, and reports will be added in approved later phases."
            />
          </CardContent>
        </Card>
      </div>

      {status === 'unauthenticated' && !error && (
        <div className="mt-6">
          <StatusBlock
            variant="unauthorized"
            message="You are not signed in. This Phase 1 page shows the dashboard layout foundation; full route protection and login redirect flow are implemented in Phase 4."
          />
        </div>
      )}
      {error && (
        <div className="mt-6">
          <StatusBlock variant="network" message={error} />
        </div>
      )}
    </DashboardShell>
  );
}
