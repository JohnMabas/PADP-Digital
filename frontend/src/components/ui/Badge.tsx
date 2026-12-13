import { cn } from '@/lib/utils';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';

const toneStyles: Record<BadgeTone, string> = {
  neutral: 'bg-surface-subtle text-ink-muted border-border',
  success: 'bg-success-soft text-success border-[#cde0d4]',
  warning: 'bg-warning-soft text-warning border-[#ecdcbc]',
  danger: 'bg-danger-soft text-danger border-[#efcfcb]',
  info: 'bg-info-soft text-info border-[#ccdde8]',
  brand: 'bg-brand-50 text-brand-800 border-brand-200',
};

export interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span className={cn('inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium', toneStyles[tone], className)}>
      {children}
    </span>
  );
}
