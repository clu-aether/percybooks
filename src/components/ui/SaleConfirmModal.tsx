import { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../lib/formatters';

export interface SaleConfirmSummary {
  bookTitle: string;
  unitPrice: number;
  quantity: number;
  currentStock: number;
  customer: string;
  dni?: string;
  channel: string;
  paymentMethod: string;
  date?: string;
  time?: string;
  notes?: string;
}

export interface SaleConfirmModalProps {
  open: boolean;
  summary: SaleConfirmSummary | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function SaleConfirmModal({
  open,
  summary,
  onCancel,
  onConfirm,
}: SaleConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open || !summary) return null;

  const total = Number((summary.quantity * summary.unitPrice).toFixed(2));
  const remainingStock = summary.currentStock - summary.quantity;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Confirmar registro de venta"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1E40AF]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Confirmar venta</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Revisa los datos antes de registrar y descontar el stock.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar confirmación de venta"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm">
          <div className="rounded-lg border border-slate-200 bg-slate-50/75 p-3">
            <p className="text-[11px] font-medium text-slate-500">Obra</p>
            <p className="mt-0.5 font-semibold text-slate-900">{summary.bookTitle}</p>
            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
              {formatNumber(summary.quantity)} u. × {formatCurrency(summary.unitPrice)} · Stock:{' '}
              {formatNumber(summary.currentStock)} → <strong>{formatNumber(remainingStock)} u.</strong>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="col-span-2">
              <p className="text-slate-500">Cliente</p>
              <p className="mt-0.5 font-medium text-slate-900">{summary.customer}</p>
            </div>
            <div>
              <p className="text-slate-500">DNI</p>
              <p className="mt-0.5 font-mono text-slate-900">{summary.dni || 'No registrado'}</p>
            </div>
            <div>
              <p className="text-slate-500">Canal</p>
              <p className="mt-0.5 text-slate-900">{summary.channel}</p>
            </div>
            <div>
              <p className="text-slate-500">Método de pago</p>
              <p className="mt-0.5 text-slate-900">{summary.paymentMethod}</p>
            </div>
            {(summary.date || summary.time) && (
              <div>
                <p className="text-slate-500">Fecha y hora</p>
                <p className="mt-0.5 font-mono text-slate-900 tabular-nums">
                  {[summary.date, summary.time].filter(Boolean).join(' · ')}
                </p>
              </div>
            )}
            {summary.notes && (
              <div className="col-span-2">
                <p className="text-slate-500">Notas</p>
                <p className="mt-0.5 text-slate-800">{summary.notes}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/60 px-4 py-3">
            <span className="text-xs font-semibold text-slate-700">Total a cobrar</span>
            <span className="font-mono text-lg font-bold text-[#1E40AF] tabular-nums">
              {formatCurrency(total)}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50/50 px-6 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Volver y corregir
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] cursor-pointer"
          >
            Confirmar venta
          </button>
        </div>
      </div>
    </div>
  );
}
