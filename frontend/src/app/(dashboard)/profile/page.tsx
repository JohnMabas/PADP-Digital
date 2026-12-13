'use client';

import { DashboardShell } from '@/components/layout/DashboardShell';
import { PageHeader } from '@/components/shared';
import { Card, CardContent, EmptyState } from '@/components/ui';
import { useAuth } from '@/providers';

export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <DashboardShell user={user} title="Profile">
      <PageHeader title="Profile" description="Profile details will be connected to authenticated user data in the authentication phase." />
      <div className="mt-6">
        <Card>
          <CardContent className="py-6">
            <EmptyState title="Profile module pending" description="No profile editing or account settings are implemented in Phase 1." />
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
