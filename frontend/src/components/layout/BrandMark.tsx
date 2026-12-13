import { Leaf } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-700 text-white shadow-sm" aria-hidden="true">
        <Leaf className="h-5 w-5" />
      </div>
      <div className={cn(compact && 'sr-only sm:not-sr-only')}>
        <p className="text-sm font-semibold leading-5 text-ink">PADP Digital</p>
        <p className="text-[11px] leading-4 text-ink-muted">Plateau Agricultural Development Programme</p>
      </div>
    </div>
  );
}
