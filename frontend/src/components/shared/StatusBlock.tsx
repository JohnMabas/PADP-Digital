import type { LucideIcon } from 'lucide-react';
import { AlertCircle, LockKeyhole, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

type StatusVariant = 'error' | 'network' | 'unauthorized' | 'not-found';

const config: Record<StatusVariant, { icon: LucideIcon; title: string; tone: string }> = {
  error: { icon: AlertCircle, title: 'Something went wrong', tone: 'text-danger bg-danger-soft border-[#efcfcb]' },
  network: { icon: WifiOff, title: 'Connection problem', tone: 'text-warning bg-warning-soft border-[#ecdcbc]' },
  unauthorized: { icon: LockKeyhole, title: 'Access restricted', tone: 'text-info bg-info-soft border-[#ccdde8]' },
  'not-found': { icon: AlertCircle, title: 'Page not found', tone: 'text-ink-muted bg-surface-muted border-border' },
};

export interface StatusBlockProps {
  variant: StatusVariant;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function StatusBlock({ variant, title, message, actionLabel, onAction, className }: StatusBlockProps) {
  const c = config[variant];
  const Icon = c.icon;
  return (
    <div className={cn('rounded-md border px-5 py-6', c.tone, className)} role={variant === 'error' ? 'alert' : 'status'}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold">{title ?? c.title}</h2>
          <p className="mt-1 text-sm opacity-90">{message}</p>
          {actionLabel && onAction && (
            <div className="mt-4">
              <Button variant="outline" size="sm" onClick={onAction}>{actionLabel}</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
