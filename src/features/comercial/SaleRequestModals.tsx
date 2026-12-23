import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, Ban, Search, ShieldCheck, X } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../lib/formatters';
import type { Book, SalesOrder } from '../../types/erp';

export interface SaleRequestModalProps {
  open: boolean;
  sale: SalesOrder | null;
  initialMode: 'edit' | 'cancel';
  books: Book[];
  onClose: () => void;
  onSubmit: (payload: {
    saleId: string;
    type: 'edit' | 'cancel';
    reason: string;
    proposedBookId?: string;
    proposedItemsCount?: number;
    proposedPaymentMethod?: string;
  }) => { ok: boolean; error?: string };
}

export function SaleRequestModal({
  open,
  sale,
  initialMode,
  books,
  onClose,
  onSubmit,
}: SaleRequestModalProps) {
  const [mode, setMode] = useState<'edit' | 'cancel'>(initialMode);
  const [bookId, setBookId] = useState('');
  const [bookQuery, setBookQuery] = useState('');
  const [bookDropdownOpen, setBookDropdownOpen] = useState(false);
  const [itemsCount, setItemsCount] = useState('1');
  const [paymentMethod, setPaymentMethod] = useState('Efectivo');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !sale) return;
    setMode(initialMode);
    setBookId(sale.bookId ?? '');
    const linked = sale.bookId ? books.find((b) => b.id === sale.bookId) : undefined;
    setBookQuery(linked?.title ?? sale.bookTitle ?? '');
    setBookDropdownOpen(false);
    setItemsCount(String(sale.itemsCount));
    setPaymentMethod(sale.paymentMethod ?? 'Efectivo');
    setReason('');
    setError('');
  }, [open, sale, initialMode, books]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setBookDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeBooks = useMemo(() => books.filter((b) => !b.hidden), [books]);
  const matchingBooks = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    const list = !q
      ? activeBooks
      : activeBooks.filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.author.toLowerCase().includes(q) ||
            b.isbn.toLowerCase().includes(q)
        );
    return list.slice(0, 6);
  }, [activeBooks, bookQuery]);

  if (!open || !sale) return null;

  const selectedBook = books.find((b) => b.id === bookId) ?? null;
  const isSameBook = Boolean(selectedBook && selectedBook.id === sale.bookId);
  const unitPrice = selectedBook
    ? isSameBook
      ? sale.unitPrice !== undefined
        ? sale.unitPrice
        : sale.itemsCount > 0
          ? Number((sale.total / sale.itemsCount).toFixed(2))
          : selectedBook.price
      : selectedBook.price
    : 0;
  const qtyNum = Math.max(1, Math.floor(Number(itemsCount) || 1));
  const proposedTotal = Number((qtyNum * unitPrice).toFixed(2));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!reason.trim()) {
      setError('Debes explicar el motivo de la solicitud.');
      return;
    }
    const result = onSubmit({
      saleId: sale.id,
      type: mode,
      reason: reason.trim(),
      proposedBookId: mode === 'edit' ? bookId : undefined,
      proposedItemsCount: mode === 'edit' ? qtyNum : undefined,
      proposedPaymentMethod: mode === 'edit' ? paymentMethod : undefined,
    });
    if (!result.ok) {
      setError(result.error ?? 'No se pudo enviar la solicitud.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`Solicitar aprobación para ${sale.code}`}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                mode === 'cancel'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {mode === 'cancel' ? (
                <Ban className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Solicitar aprobación · <span className="font-mono">{sale.code}</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Administración o Gerencia revisará tu solicitud antes de aplicar el cambio.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar solicitud"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="erp-scroll max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          {/* Mode switch */}
          <div className="inline-flex w-full rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('edit');
                setError('');
              }}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'edit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cambiar libro, cantidad o pago
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('cancel');
                setError('');
              }}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'cancel'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Anular venta
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/75 p-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Venta actual</p>
            <p className="mt-0.5 tabular-nums">
              {sale.bookTitle || 'Sin obra'} · {formatNumber(sale.itemsCount)} u. ·{' '}
              {sale.paymentMethod || 'Efectivo'} ·{' '}
              <strong className="text-slate-900">{formatCurrency(sale.total)}</strong>
            </p>
          </div>

          {mode === 'edit' && (
            <div className="space-y-3">
              <div ref={pickerRef} className="relative">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Libro propuesto
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={bookQuery}
                    onFocus={() => setBookDropdownOpen(true)}
                    onChange={(e) => {
                      setBookQuery(e.target.value);
                      setBookId('');
                      setBookDropdownOpen(true);
                    }}
                    placeholder="Buscar libro..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
                  />
                </div>
                {bookDropdownOpen && matchingBooks.length > 0 && (
                  <ul className="erp-scroll absolute left-0 right-0 top-full z-20 mt-1 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    {matchingBooks.map((book) => (
                      <li key={book.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setBookId(book.id);
                            setBookQuery(book.title);
                            setBookDropdownOpen(false);
                            setError('');
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">{book.title}</p>
                            <p className="text-[11px] text-slate-500">Stock: {book.stock} u.</p>
                          </div>
                          <span className="shrink-0 font-mono font-semibold text-[#1E40AF]">
                            {formatCurrency(book.price)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Cantidad
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={itemsCount}
                    onChange={(e) => setItemsCount(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Forma de pago
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs focus:border-[#1E40AF] focus:outline-none"
                  >
                    <option>Efectivo</option>
                    <option>Yape / Plin</option>
                    <option>Tarjeta</option>
                    <option>Transferencia</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Nuevo total
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={selectedBook ? formatCurrency(proposedTotal) : '—'}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="sale-request-reason"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Motivo de la solicitud *
            </label>
            <textarea
              id="sale-request-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                mode === 'cancel'
                  ? 'Ej. Cliente desistió de la compra, venta duplicada, error de cobro...'
                  : 'Ej. Cliente cambió el libro, pidió 1 unidad más o pagó con Yape en lugar de efectivo...'
              }
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              autoFocus
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50/50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
              mode === 'cancel'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#1E40AF] hover:bg-[#1E3A8A]'
            }`}
          >
            Enviar solicitud
          </button>
        </div>
      </form>
    </div>
  );
}

export interface RejectRequestModalProps {
  open: boolean;
  saleCode: string;
  onCancel: () => void;
  onConfirm: (reason: string) => { ok: boolean; error?: string };
}

export function RejectRequestModal({
  open,
  saleCode,
  onCancel,
  onConfirm,
}: RejectRequestModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setReason('');
      setError('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Indica el motivo del rechazo.');
      return;
    }
    const res = onConfirm(reason.trim());
    if (!res.ok) {
      setError(res.error ?? 'No se pudo rechazar la solicitud.');
      return;
    }
    setReason('');
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <form
        role="alertdialog"
        aria-modal="true"
        aria-label={`Rechazar solicitud de ${saleCode}`}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <h3 className="text-base font-semibold text-slate-900">
          Rechazar solicitud · <span className="font-mono">{saleCode}</span>
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          La venta permanecerá sin cambios y el rechazo quedará registrado en el Historial.
        </p>
        <div className="mt-4">
          <label
            htmlFor="reject-req-reason"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Motivo del rechazo *
          </label>
          <textarea
            id="reject-req-reason"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ej. Comprobante ya emitido, verificar primero con caja..."
            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            autoFocus
          />
          {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
          >
            Rechazar solicitud
          </button>
        </div>
      </form>
    </div>
  );
}
