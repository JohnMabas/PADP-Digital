import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

type AlertTone = 'info' | 'success' | 'warning' | 'error';

const styles: Record<AlertTone, { wrap: string; icon: typeof Info }> = {
  info: { wrap: 'bg-info-soft border-[#ccdde8] text-[#2f5a74]', icon: Info },
  success: { wrap: 'bg-success-soft border-[#cde0d4] text-[#245f3d]', icon: CheckCircle2 },
  warning: { wrap: 'bg-warning-soft border-[#ecdcbc] text-[#7a4d14]', icon: TriangleAlert },
  error: { wrap: 'bg-danger-soft border-[#efcfcb] text-[#8f3a30]', icon: AlertCircle },
};

export interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  const Icon = styles[tone].icon;
  return (
    <div className={cn('flex gap-3 rounded-md border px-4 py-3 text-sm', styles[tone].wrap, className)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        <div className={cn(title && 'mt-0.5')}>{children}</div>
      </div>
    </div>
  );
}
