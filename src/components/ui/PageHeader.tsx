import type { ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
  meta?: string;
}

export function PageHeader({ title, description, actions, meta }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 max-w-2xl">
        {meta && (
          <p className="mb-1 text-xs font-medium text-slate-500">{meta}</p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[26px]" style={{ textWrap: 'balance' }}>
          {title}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{description}</p>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}
