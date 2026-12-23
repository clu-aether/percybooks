import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export interface StatCardProps {
  label: string;
  value: string;
  context: string;
  trend?: {
    value: string;
    direction: 'up' | 'down' | 'neutral';
  };
  onClick?: () => void;
}

export function StatCard({ label, value, context, trend, onClick }: StatCardProps) {
  const trendColor =
    trend?.direction === 'up'
      ? 'text-emerald-700'
      : trend?.direction === 'down'
        ? 'text-red-700'
        : 'text-slate-600';

  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium text-slate-600">{label}</span>
        {trend && (
          <span className={`inline-flex shrink-0 items-center gap-0.5 text-xs font-medium tabular-nums ${trendColor}`}>
            {trend.direction === 'up' && <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
            {trend.direction === 'down' && <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />}
            {trend.value}
          </span>
        )}
      </div>
      <div className="mt-2.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {value}
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{context}</p>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      {content}
    </div>
  );
}
