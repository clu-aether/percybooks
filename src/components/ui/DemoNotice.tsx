import { Info } from 'lucide-react';

export interface DemoNoticeProps {
  message?: string;
}

export function DemoNotice({
  message = 'Vista con datos de demostración. Ninguna acción realiza cambios en servidor ni base de datos.',
}: DemoNoticeProps) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600 sm:px-6 lg:px-8">
      <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
      <span className="truncate">{message}</span>
    </div>
  );
}
