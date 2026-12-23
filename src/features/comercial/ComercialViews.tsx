import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DEMO_SUPPLIERS } from '../../data/demoData';
import { formatCurrency, formatNumber } from '../../lib/formatters';
import type { Book, Customer, PurchaseOrder, SalesOrder, UserRole } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';
import { SlideOverForm } from '../../components/ui/SlideOverForm';

function todayLabel(): string {
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

function addDaysLabel(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function FeedbackBanner({
  feedback,
  onDismiss,
}: {
  feedback: { type: 'success' | 'error'; message: string } | null;
  onDismiss: () => void;
}) {
  if (!feedback) return null;
  const isError = feedback.type === 'error';
  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
        isError
          ? 'border-red-200 bg-red-50 text-red-800'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      <div className="flex items-center gap-2">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>{feedback.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cerrar aviso"
        className="rounded p-0.5 hover:bg-black/5"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function DeleteConfirmDialog({
  open,
  title,
  description,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Sí, eliminar
          </button>
        </div>
      </div>
    </div>
  );
}

function CancelSaleDialog({
  open,
  sale,
  linkedBookTitle,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  sale: SalesOrder | null;
  linkedBookTitle?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => { ok: boolean; error?: string };
}) {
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

  if (!open || !sale) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Escribe el motivo de la anulación para conservar el registro.');
      return;
    }
    const result = onConfirm(trimmed);
    if (!result.ok) {
      setError(result.error ?? 'No se pudo anular la venta.');
      return;
    }
    setReason('');
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <form
        role="alertdialog"
        aria-modal="true"
        aria-label="Anular venta"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Ban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">¿Anular esta venta?</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {linkedBookTitle
                ? `La venta ${sale.code} (${formatCurrency(sale.total)}) quedará registrada como "Anulada" y se devolverán ${sale.itemsCount} u. al stock de "${linkedBookTitle}".`
                : `La venta ${sale.code} de ${sale.customer} (${formatCurrency(sale.total)}) se conservará en el historial con estado "Anulada".`}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="cancel-sale-reason"
            className="mb-1.5 block text-xs font-medium text-slate-700"
          >
            Motivo de anulación *
          </label>
          <textarea
            id="cancel-sale-reason"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ej. Error en el monto cobrado, cliente solicitó devolución, venta duplicada..."
            className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            autoFocus
          />
          {error && (
            <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Anular venta
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * COMPRAS
 * ==========================================================================*/
export interface ComprasViewProps {
  books: Book[];
  purchases: PurchaseOrder[];
  onAddPurchase: (order: PurchaseOrder) => void;
  onUpdatePurchase: (order: PurchaseOrder) => void;
  onDeletePurchase: (id: string) => void;
}

interface PurchaseFormState {
  code: string;
  bookId: string;
  supplier: string;
  date: string;
  expectedDate: string;
  itemsCount: string;
  total: string;
  status: PurchaseOrder['status'];
  notes: string;
}

function formatWorkSubLabel(book?: Book): string {
  if (!book) return '';
  if (!book.workType || book.workType === 'Novela') {
    if (book.saga) {
      return `${book.saga}${book.sagaNumber != null ? ` #${book.sagaNumber}` : ''} · ${book.author}`;
    }
    return book.author;
  }
  if (book.workType === 'Manga') {
    return [
      'Manga',
      book.seriesName,
      book.volumeNumber != null ? `Tomo ${book.volumeNumber}` : undefined,
      book.demography,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return [
    'Cómic',
    book.comicUniverse,
    book.comicSeries || book.mainCharacter,
    book.issueNumber != null ? `#${book.issueNumber}` : undefined,
    book.variantCover ? 'Portada variante' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function ComprasView({
  books,
  purchases,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
}: ComprasViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todas');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PurchaseOrder | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formError, setFormError] = useState('');

  const [bookQuery, setBookQuery] = useState('');
  const [bookDropdownOpen, setBookDropdownOpen] = useState(false);
  const bookPickerRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<PurchaseFormState>({
    code: '',
    bookId: '',
    supplier: DEMO_SUPPLIERS[0]?.name ?? '',
    date: todayLabel(),
    expectedDate: addDaysLabel(7),
    itemsCount: '10',
    total: '0.00',
    status: 'Borrador',
    notes: '',
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (bookPickerRef.current && !bookPickerRef.current.contains(e.target as Node)) {
        setBookDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!selectedOrder) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedOrder(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedOrder]);

  const activeBooks = useMemo(() => books.filter((b) => !b.hidden), [books]);
  const selectedBook = useMemo(
    () => books.find((b) => b.id === form.bookId) ?? null,
    [books, form.bookId]
  );

  const matchingBooks = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    const list = !q
      ? activeBooks
      : activeBooks.filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.author.toLowerCase().includes(q) ||
            b.isbn.toLowerCase().includes(q) ||
            (b.workType ?? 'Novela').toLowerCase().includes(q) ||
            (b.seriesName ?? '').toLowerCase().includes(q) ||
            (b.mainCharacter ?? '').toLowerCase().includes(q)
        );
    return list.slice(0, 6);
  }, [activeBooks, bookQuery]);

  const openCreate = () => {
    const nextSeq = 185 + purchases.length;
    setEditingOrder(null);
    setFormError('');
    setBookQuery('');
    setBookDropdownOpen(false);
    setForm({
      code: `OC-2026-0${nextSeq}`,
      bookId: '',
      supplier: '',
      date: todayLabel(),
      expectedDate: addDaysLabel(7),
      itemsCount: '10',
      total: '0.00',
      status: 'Borrador',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (order: PurchaseOrder) => {
    setSelectedOrder(null);
    setEditingOrder(order);
    setFormError('');
    const linked = order.bookId ? books.find((b) => b.id === order.bookId) : null;
    setBookQuery(linked ? linked.title : order.bookTitle ?? '');
    setBookDropdownOpen(false);
    setForm({
      code: order.code,
      bookId: order.bookId ?? '',
      supplier: order.supplier,
      date: order.date,
      expectedDate: order.expectedDate,
      itemsCount: String(order.itemsCount),
      total: linked ? (order.itemsCount * linked.cost).toFixed(2) : order.total.toFixed(2),
      status: order.status,
      notes: order.notes ?? '',
    });
    setDrawerOpen(true);
  };

  const handleSelectBook = (book: Book) => {
    const qty = Math.max(1, Math.floor(Number(form.itemsCount) || 1));
    setForm((f) => ({
      ...f,
      bookId: book.id,
      supplier: f.supplier.trim() || book.publisher,
      total: (qty * book.cost).toFixed(2),
    }));
    setBookQuery(book.title);
    setBookDropdownOpen(false);
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const supplier = form.supplier.trim();
    const code = form.code.trim();
    const itemsCount = Math.max(0, Math.floor(Number(form.itemsCount) || 0));

    if (!selectedBook) {
      setFormError('Selecciona la obra del inventario que se está comprando.');
      return;
    }
    if (!supplier) {
      setFormError('Ingresa el nombre del proveedor o editorial.');
      return;
    }
    if (!code) {
      setFormError('Ingresa un código de orden.');
      return;
    }
    if (itemsCount <= 0) {
      setFormError('La cantidad de ejemplares debe ser mayor a 0.');
      return;
    }

    const unitCost = selectedBook.cost;
    const computedTotal = Number((itemsCount * unitCost).toFixed(2));

    if (editingOrder) {
      const updated: PurchaseOrder = {
        ...editingOrder,
        code,
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        unitCost,
        supplier,
        date: form.date.trim() || editingOrder.date,
        expectedDate: form.expectedDate.trim() || editingOrder.expectedDate,
        itemsCount,
        total: computedTotal,
        status: form.status,
        notes: form.notes.trim() || undefined,
      };
      onUpdatePurchase(updated);
      setFeedback({ type: 'success', message: `Orden de compra ${updated.code} actualizada.` });
    } else {
      const created: PurchaseOrder = {
        id: `po-local-${Date.now()}`,
        code,
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        unitCost,
        supplier,
        date: form.date.trim() || todayLabel(),
        expectedDate: form.expectedDate.trim() || addDaysLabel(7),
        itemsCount,
        total: computedTotal,
        status: form.status,
        notes: form.notes.trim() || undefined,
      };
      onAddPurchase(created);
      setFeedback({
        type: 'success',
        message: `Orden de compra ${created.code} registrada para "${selectedBook.title}".`,
      });
    }

    setDrawerOpen(false);
    setEditingOrder(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    onDeletePurchase(pendingDelete.id);
    if (selectedOrder?.id === pendingDelete.id) setSelectedOrder(null);
    setFeedback({
      type: 'success',
      message: `Orden de compra ${pendingDelete.code} eliminada.`,
    });
    setPendingDelete(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      const mStatus = statusFilter === 'Todas' || p.status === statusFilter;
      const mQuery =
        !q ||
        p.code.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        (p.bookTitle ?? '').toLowerCase().includes(q);
      return mStatus && mQuery;
    });
  }, [purchases, search, statusFilter]);

  const inTransit = purchases.filter((p) => p.status === 'En tránsito');
  const approved = purchases.filter((p) => p.status === 'Aprobada');
  const totalMonth = purchases.reduce((sum, p) => sum + p.total, 0);

  const columns: ColumnDef<PurchaseOrder>[] = [
    { key: 'code', header: 'Orden', render: (r) => <span className="font-mono text-xs font-medium text-slate-900">{r.code}</span> },
    {
      key: 'book',
      header: 'Obra',
      render: (r) => {
        const linked = r.bookId ? books.find((b) => b.id === r.bookId) : undefined;
        const unit = r.unitCost ?? linked?.cost;
        return (
          <div className="min-w-0 max-w-[230px]">
            <div className="truncate font-semibold text-slate-900">
              {r.bookTitle || linked?.title || 'Sin obra asignada'}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              {unit != null ? `P. compra: ${formatCurrency(unit)}` : '—'}
              {linked?.workType && linked.workType !== 'Novela'
                ? ` · ${
                    linked.workType === 'Manga'
                      ? ['Manga', linked.volumeNumber != null ? `Tomo ${linked.volumeNumber}` : undefined].filter(Boolean).join(' ')
                      : ['Cómic', linked.issueNumber != null ? `#${linked.issueNumber}` : undefined].filter(Boolean).join(' ')
                  }`
                : ''}
            </div>
          </div>
        );
      },
    },
    { key: 'supplier', header: 'Proveedor / Editorial', render: (r) => <span className="text-slate-700">{r.supplier}</span> },
    { key: 'expected', header: 'Llegada est.', render: (r) => <span className="text-xs text-slate-600">{r.expectedDate}</span> },
    { key: 'items', header: 'Ejemp.', align: 'right', render: (r) => <span className="font-mono">{formatNumber(r.itemsCount)}</span> },
    { key: 'total', header: 'Total', align: 'right', render: (r) => <span className="font-mono font-medium text-slate-900">{formatCurrency(r.total)}</span> },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEdit(r);
            }}
            aria-label={`Editar orden ${r.code}`}
            title="Editar orden"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E40AF]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPendingDelete(r);
            }}
            aria-label={`Eliminar orden ${r.code}`}
            title="Eliminar orden"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Comercialización"
        title="Compras"
        description="Gestión de órdenes de compra a editoriales, edición y eliminación de registros de reposición."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nueva orden</span>
          </button>
        }
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Órdenes en tránsito"
          value={String(inTransit.length)}
          context={`${formatCurrency(inTransit.reduce((s, p) => s + p.total, 0))} comprometidos`}
        />
        <StatCard
          label="Aprobadas por despachar"
          value={String(approved.length)}
          context={`${formatNumber(approved.reduce((s, p) => s + p.itemsCount, 0))} ejemplares solicitados`}
        />
        <StatCard
          label="Total compras mes"
          value={formatCurrency(totalMonth)}
          context={`${purchases.length} órdenes registradas`}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por código u editorial..."
        tabs={[
          { value: 'Todas', label: 'Todas' },
          { value: 'En tránsito', label: 'En tránsito' },
          { value: 'Aprobada', label: 'Aprobadas' },
          { value: 'Recibida', label: 'Recibidas' },
          { value: 'Borrador', label: 'Borrador' },
        ]}
        activeTab={statusFilter}
        onTabChange={setStatusFilter}
      />

      <DataTable
        columns={columns}
        rows={filtered}
        onRowClick={(row) => setSelectedOrder(row)}
        footerSummary="Haz clic en una orden para ver detalles, editarla o eliminarla (demo)."
      />

      {/* Purchase Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Orden de compra ${selectedOrder.code}`}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Orden de compra</p>
                <h2 className="mt-0.5 font-mono text-lg font-semibold text-slate-900">
                  {selectedOrder.code}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Cerrar detalle de orden"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              {(() => {
                const linked = selectedOrder.bookId
                  ? books.find((b) => b.id === selectedOrder.bookId)
                  : undefined;
                const unitCost = selectedOrder.unitCost ?? linked?.cost;
                return (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <p className="text-xs text-slate-500">Obra comprada</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {selectedOrder.bookTitle || linked?.title || 'Sin obra asignada'}
                      </p>
                      {linked && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatWorkSubLabel(linked)}
                        </p>
                      )}
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-500">Proveedor / Editorial</p>
                      <p className="mt-0.5 font-semibold text-slate-900">{selectedOrder.supplier}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Fecha de emisión</p>
                      <p className="mt-0.5 font-medium text-slate-900">{selectedOrder.date}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Llegada estimada</p>
                      <p className="mt-0.5 font-medium text-slate-900">{selectedOrder.expectedDate}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Precio de compra unit.</p>
                      <p className="mt-0.5 font-mono font-medium text-slate-900">
                        {unitCost != null ? formatCurrency(unitCost) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Ejemplares</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-900">
                        {formatNumber(selectedOrder.itemsCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Importe total</p>
                      <p className="mt-0.5 font-mono font-semibold text-[#1E40AF]">
                        {formatCurrency(selectedOrder.total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Estado</p>
                      <div className="mt-0.5">
                        <StatusText label={selectedOrder.status} tone={getStatusTone(selectedOrder.status)} />
                      </div>
                    </div>
                  </div>
                );
              })()}
              {selectedOrder.notes && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">Notas de recepción</p>
                  <p className="mt-1">{selectedOrder.notes}</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setPendingDelete(selectedOrder)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Eliminar</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(selectedOrder)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar orden</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Purchase SlideOver */}
      <SlideOverForm
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingOrder(null);
        }}
        title={editingOrder ? `Editar orden ${editingOrder.code}` : 'Nueva orden de compra'}
        subtitle={
          editingOrder
            ? 'Actualiza los datos de la orden de reposición.'
            : 'Registra una nueva orden de compra a una editorial o proveedor.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div ref={bookPickerRef} className="relative">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Obra del inventario * (usa su precio de compra registrado)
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
                  setForm((f) => ({ ...f, bookId: '', total: '0.00' }));
                  setBookDropdownOpen(true);
                }}
                placeholder="Buscar libro, historieta o manga..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
              {bookQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setBookQuery('');
                    setForm((f) => ({ ...f, bookId: '', total: '0.00' }));
                  }}
                  aria-label="Limpiar obra"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {bookDropdownOpen && matchingBooks.length > 0 && (
              <ul className="erp-scroll absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                {matchingBooks.map((book) => (
                  <li key={book.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectBook(book)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{book.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {formatWorkSubLabel(book)} · Stock actual: {book.stock} u.
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-[#1E40AF]">
                        {formatCurrency(book.cost)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {selectedBook && (
              <p className="mt-1 text-[11px] text-slate-500">
                P. compra registrado: <strong className="font-mono text-slate-800">{formatCurrency(selectedBook.cost)}</strong> c/u
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Código de orden *</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Estado</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as PurchaseOrder['status'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option value="Borrador">Borrador</option>
                <option value="Aprobada">Aprobada</option>
                <option value="En tránsito">En tránsito</option>
                <option value="Recibida">Recibida</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Proveedor / Editorial *</label>
            <input
              type="text"
              list="percybooks-suppliers"
              value={form.supplier}
              onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
              placeholder="Ej. Editorial Planeta Perú"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
            <datalist id="percybooks-suppliers">
              {DEMO_SUPPLIERS.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Fecha de emisión</label>
              <input
                type="text"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                placeholder="Ej. 22 dic 2026"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Llegada estimada</label>
              <input
                type="text"
                value={form.expectedDate}
                onChange={(e) => setForm((f) => ({ ...f, expectedDate: e.target.value }))}
                placeholder="Ej. 29 dic 2026"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Ejemplares *</label>
              <input
                type="number"
                min={1}
                step={1}
                value={form.itemsCount}
                onChange={(e) => {
                  const nextQty = e.target.value;
                  const qtyNum = Math.max(0, Math.floor(Number(nextQty) || 0));
                  setForm((f) => ({
                    ...f,
                    itemsCount: nextQty,
                    total: selectedBook ? (qtyNum * selectedBook.cost).toFixed(2) : f.total,
                  }));
                }}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Total automático (S/)
              </label>
              <input
                type="text"
                readOnly
                value={
                  selectedBook
                    ? formatCurrency((Math.max(0, Math.floor(Number(form.itemsCount) || 0))) * selectedBook.cost)
                    : 'S/ 0.00'
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-semibold text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Notas de recepción</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Condiciones de empaque, guía o despacho..."
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setEditingOrder(null);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
            >
              {editingOrder ? 'Guardar cambios' : 'Registrar orden'}
            </button>
          </div>
        </form>
      </SlideOverForm>

      <DeleteConfirmDialog
        open={Boolean(pendingDelete)}
        title="¿Eliminar orden de compra?"
        description={
          pendingDelete
            ? `Se eliminará la orden ${pendingDelete.code} (${pendingDelete.supplier}) por ${formatCurrency(pendingDelete.total)}. Esta acción no se puede deshacer en esta sesión.`
            : ''
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/* ============================================================================
 * VENTAS
 * ==========================================================================*/
export interface VentasViewProps {
  activeRole: UserRole;
  books: Book[];
  salesOrders: SalesOrder[];
  onRegisterSale: (payload: {
    bookId: string;
    quantity: number;
    customer: string;
    dni?: string;
    channel: SalesOrder['channel'];
    paymentMethod?: string;
    status?: SalesOrder['status'];
    notes?: string;
  }) => { ok: boolean; error?: string; orderCode?: string; remainingStock?: number };
  onAddManualSale: (order: SalesOrder) => void;
  onUpdateSale: (order: SalesOrder) => { ok: boolean; error?: string };
  onCancelSale: (
    id: string,
    reason: string
  ) => { ok: boolean; error?: string; restoredUnits?: number; bookTitle?: string };
}

interface SaleFormState {
  bookId: string;
  customer: string;
  dni: string;
  channel: SalesOrder['channel'];
  paymentMethod: string;
  date: string;
  itemsCount: string;
  total: string;
  status: SalesOrder['status'];
  notes: string;
}

export function VentasView({
  activeRole,
  books,
  salesOrders,
  onRegisterSale,
  onAddManualSale,
  onUpdateSale,
  onCancelSale,
}: VentasViewProps) {
  const canCancelSales = activeRole !== 'ventas';
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('Todos');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<SalesOrder | null>(null);
  const [selectedSale, setSelectedSale] = useState<SalesOrder | null>(null);
  const [pendingCancel, setPendingCancel] = useState<SalesOrder | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formError, setFormError] = useState('');

  const [bookQuery, setBookQuery] = useState('');
  const [bookDropdownOpen, setBookDropdownOpen] = useState(false);
  const bookPickerRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<SaleFormState>({
    bookId: '',
    customer: '',
    dni: '',
    channel: 'Tienda física',
    paymentMethod: 'Efectivo',
    date: todayLabel(),
    itemsCount: '1',
    total: '0.00',
    status: 'Entregado',
    notes: '',
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (bookPickerRef.current && !bookPickerRef.current.contains(e.target as Node)) {
        setBookDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!selectedSale) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSale(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedSale]);

  const activeBooks = useMemo(() => books.filter((b) => !b.hidden), [books]);
  const selectedBook = useMemo(
    () => books.find((b) => b.id === form.bookId) ?? null,
    [books, form.bookId]
  );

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

  const openCreate = () => {
    setEditingSale(null);
    setFormError('');
    setBookQuery('');
    setBookDropdownOpen(false);
    setForm({
      bookId: '',
      customer: '',
      dni: '',
      channel: 'Tienda física',
      paymentMethod: 'Efectivo',
      date: todayLabel(),
      itemsCount: '1',
      total: '0.00',
      status: 'Entregado',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (sale: SalesOrder) => {
    if (sale.status === 'Anulada') return;
    setSelectedSale(null);
    setEditingSale(sale);
    setFormError('');
    const linkedBook = sale.bookId ? books.find((b) => b.id === sale.bookId) : null;
    setBookQuery(linkedBook ? linkedBook.title : '');
    setBookDropdownOpen(false);
    setForm({
      bookId: sale.bookId ?? '',
      customer: sale.customer,
      dni: sale.dni ?? '',
      channel: sale.channel,
      paymentMethod: sale.paymentMethod ?? 'Efectivo',
      date: sale.date,
      itemsCount: String(sale.itemsCount),
      total: sale.total.toFixed(2),
      status: sale.status,
      notes: sale.notes ?? '',
    });
    setDrawerOpen(true);
  };

  const handleSelectBook = (book: Book) => {
    const qty = Math.max(1, Math.floor(Number(form.itemsCount) || 1));
    setForm((f) => ({
      ...f,
      bookId: book.id,
      total: (qty * book.price).toFixed(2),
    }));
    setBookQuery(book.title);
    setBookDropdownOpen(false);
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const customer = form.customer.trim();
    const dni = form.dni.trim() || undefined;
    const qty = Math.max(1, Math.floor(Number(form.itemsCount) || 0));

    if (!selectedBook) {
      setFormError('Selecciona la obra del inventario que se está vendiendo.');
      return;
    }
    if (!customer) {
      setFormError('Ingresa el nombre completo del cliente.');
      return;
    }
    if (qty <= 0) {
      setFormError('La cantidad de ejemplares debe ser al menos 1.');
      return;
    }

    const computedTotal = Number((qty * selectedBook.price).toFixed(2));

    if (editingSale) {
      const result = onUpdateSale({
        ...editingSale,
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        unitPrice: selectedBook.price,
        customer,
        dni,
        channel: form.channel,
        paymentMethod: form.paymentMethod,
        date: form.date.trim() || editingSale.date,
        itemsCount: qty,
        total: computedTotal,
        status: form.status,
        notes: form.notes.trim() || undefined,
      });
      if (!result.ok) {
        setFormError(result.error ?? 'No se pudo actualizar la venta.');
        return;
      }
      setFeedback({ type: 'success', message: `Venta ${editingSale.code} actualizada.` });
      setDrawerOpen(false);
      setEditingSale(null);
      return;
    }

    const result = onRegisterSale({
      bookId: selectedBook.id,
      quantity: qty,
      customer,
      dni,
      channel: form.channel,
      paymentMethod: form.paymentMethod,
      status: form.status,
      notes: form.notes.trim() || undefined,
    });
    if (!result.ok) {
      setFormError(result.error ?? 'No se pudo registrar la venta.');
      return;
    }
    setFeedback({
      type: 'success',
      message: `Venta ${result.orderCode} registrada para "${selectedBook.title}" (${result.remainingStock} u. restantes).`,
    });

    setDrawerOpen(false);
  };

  const confirmCancelSale = (reason: string): { ok: boolean; error?: string } => {
    if (!pendingCancel) return { ok: false, error: 'No hay venta seleccionada.' };
    if (!canCancelSales) {
      return { ok: false, error: 'El rol Ventas no tiene permiso para anular ventas.' };
    }
    const res = onCancelSale(pendingCancel.id, reason);
    if (!res.ok) {
      return { ok: false, error: res.error ?? 'No se pudo anular la venta.' };
    }
    if (selectedSale?.id === pendingCancel.id) setSelectedSale(null);
    const stockNote =
      res.restoredUnits && res.bookTitle
        ? ` Se devolvieron ${res.restoredUnits} u. al stock de "${res.bookTitle}".`
        : '';
    setFeedback({
      type: 'success',
      message: `Venta ${pendingCancel.code} anulada y conservada en el historial.${stockNote}`,
    });
    setPendingCancel(null);
    return { ok: true };
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return salesOrders.filter((o) => {
      const mCh =
        channel === 'Todos'
          ? true
          : channel === 'Anuladas'
            ? o.status === 'Anulada'
            : o.channel === channel;
      const mQ =
        !q ||
        o.code.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        (o.bookTitle ?? '').toLowerCase().includes(q) ||
        (o.cancellationReason ?? '').toLowerCase().includes(q) ||
        (o.dni ?? '').includes(q);
      return mCh && mQ;
    });
  }, [salesOrders, search, channel]);

  const columns: ColumnDef<SalesOrder>[] = [
    { key: 'code', header: 'Pedido', render: (r) => <span className={`font-mono text-xs font-medium ${r.status === 'Anulada' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{r.code}</span> },
    {
      key: 'book',
      header: 'Obra',
      render: (r) => {
        const linked = r.bookId ? books.find((b) => b.id === r.bookId) : undefined;
        const unit = r.unitPrice ?? linked?.price;
        return (
          <div className="min-w-0 max-w-[220px]">
            <div className={`truncate font-semibold ${r.status === 'Anulada' ? 'text-slate-500' : 'text-slate-900'}`}>
              {r.bookTitle || linked?.title || 'Sin obra asignada'}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              {r.status === 'Anulada' && r.cancellationReason
                ? `Motivo: ${r.cancellationReason}`
                : unit != null
                  ? `P. venta: ${formatCurrency(unit)}`
                  : '—'}
              {r.status !== 'Anulada' && linked?.workType && linked.workType !== 'Novela'
                ? ` · ${
                    linked.workType === 'Manga'
                      ? ['Manga', linked.volumeNumber != null ? `Tomo ${linked.volumeNumber}` : undefined].filter(Boolean).join(' ')
                      : ['Cómic', linked.issueNumber != null ? `#${linked.issueNumber}` : undefined].filter(Boolean).join(' ')
                  }`
                : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'customer',
      header: 'Cliente',
      render: (r) => (
        <div>
          <div className={`font-medium ${r.status === 'Anulada' ? 'text-slate-500' : 'text-slate-900'}`}>{r.customer}</div>
          {r.dni && <div className="font-mono text-[11px] text-slate-500">DNI {r.dni}</div>}
        </div>
      ),
    },
    { key: 'channel', header: 'Canal', render: (r) => <span className="text-slate-600">{r.channel}</span> },
    { key: 'items', header: 'Ejemp.', align: 'right', render: (r) => <span className="font-mono">{formatNumber(r.itemsCount)}</span> },
    { key: 'total', header: 'Total', align: 'right', render: (r) => <span className={`font-mono font-medium ${r.status === 'Anulada' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{formatCurrency(r.total)}</span> },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center justify-end gap-1">
          {r.status !== 'Anulada' ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEdit(r);
                }}
                aria-label={`Editar venta ${r.code}`}
                title="Editar venta"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E40AF]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {canCancelSales && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingCancel(r);
                  }}
                  aria-label={`Anular venta ${r.code}`}
                  title="Anular venta"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          ) : (
            <span className="text-[11px] text-slate-400">Conservada</span>
          )}
        </div>
      ),
    },
  ];

  const activeSales = salesOrders.filter((o) => o.status !== 'Anulada');
  const voidedCount = salesOrders.length - activeSales.length;
  const todaySales = activeSales.reduce((sum, o) => sum + o.total, 0);
  const avgTicket = activeSales.length > 0 ? todaySales / activeSales.length : 0;
  const prepCount = activeSales.filter((o) => o.status === 'En preparación' || o.status === 'Pendiente').length;
  const pendingCancelBook = pendingCancel?.bookId
    ? books.find((b) => b.id === pendingCancel.bookId)
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Comercialización"
        title="Ventas y pedidos"
        description={
          canCancelSales
            ? 'Registra, edita o anula ventas minoristas conservando el historial y el motivo. Al anular, el stock se restablece automáticamente.'
            : 'Registra y consulta ventas minoristas. Para anular una venta solicita autorización de Administración o Gerencia.'
        }
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nueva venta</span>
          </button>
        }
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Ventas vigentes (demo)"
          value={formatCurrency(todaySales)}
          context={
            voidedCount > 0
              ? `${activeSales.length} vigentes · ${voidedCount} anulada(s)`
              : `${activeSales.length} ventas registradas`
          }
        />
        <StatCard label="Ticket promedio" value={formatCurrency(avgTicket)} context="Clientes minoristas" />
        <StatCard label="Pedidos por atender" value={String(prepCount)} context="Pendientes y en preparación" />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por pedido, nombre, obra o DNI..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          { value: 'Tienda física', label: 'Tienda física' },
          { value: 'WhatsApp', label: 'WhatsApp' },
          { value: 'Web', label: 'Web' },
          {
            value: 'Anuladas',
            label: voidedCount > 0 ? `Anuladas (${voidedCount})` : 'Anuladas',
          },
        ]}
        activeTab={channel}
        onTabChange={setChannel}
      />

      <DataTable
        columns={columns}
        rows={filtered}
        onRowClick={(row) => setSelectedSale(row)}
        footerSummary={
          canCancelSales
            ? 'Haz clic en una venta para ver detalles, editarla o anularla dejando registrado el motivo.'
            : 'Haz clic en una venta para ver sus detalles o editar una venta vigente.'
        }
      />

      {/* Sale Detail Modal */}
      {selectedSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedSale(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalle de venta ${selectedSale.code}`}
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Detalle de venta</p>
                <h2 className="mt-0.5 font-mono text-lg font-semibold text-slate-900">
                  {selectedSale.code}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                aria-label="Cerrar detalle de venta"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              {(() => {
                const linked = selectedSale.bookId
                  ? books.find((b) => b.id === selectedSale.bookId)
                  : undefined;
                const unitPrice = selectedSale.unitPrice ?? linked?.price;
                return (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <p className="text-xs text-slate-500">Obra vendida</p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {selectedSale.bookTitle || linked?.title || 'Sin obra asignada'}
                      </p>
                      {linked && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatWorkSubLabel(linked)}
                        </p>
                      )}
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-500">Cliente</p>
                      <p className="mt-0.5 font-semibold text-slate-900">{selectedSale.customer}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">DNI</p>
                      <p className="mt-0.5 font-mono text-slate-900">{selectedSale.dni || 'No registrado'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Canal</p>
                      <p className="mt-0.5 text-slate-900">{selectedSale.channel}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Fecha</p>
                      <p className="mt-0.5 text-slate-900">{selectedSale.date}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Método de pago</p>
                      <p className="mt-0.5 text-slate-900">{selectedSale.paymentMethod || 'Efectivo'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Precio de venta unit.</p>
                      <p className="mt-0.5 font-mono font-medium text-slate-900">
                        {unitPrice != null ? formatCurrency(unitPrice) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Ejemplares</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-900">
                        {formatNumber(selectedSale.itemsCount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Total</p>
                      <p className="mt-0.5 font-mono font-semibold text-[#1E40AF]">
                        {formatCurrency(selectedSale.total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Estado</p>
                      <div className="mt-0.5">
                        <StatusText label={selectedSale.status} tone={getStatusTone(selectedSale.status)} />
                      </div>
                    </div>
                  </div>
                );
              })()}
              {selectedSale.status === 'Anulada' && (
                <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs text-red-900">
                  <p className="font-semibold">Venta anulada</p>
                  <p className="mt-1">
                    <strong>Motivo:</strong> {selectedSale.cancellationReason || 'No especificado'}
                  </p>
                  {selectedSale.cancelledAt && (
                    <p className="mt-0.5 text-[11px] text-red-700">
                      Registrada el {selectedSale.cancelledAt}
                    </p>
                  )}
                </div>
              )}
              {selectedSale.notes && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900">Notas</p>
                  <p className="mt-1">{selectedSale.notes}</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/50 px-6 py-3.5">
              <div>
                {canCancelSales && selectedSale.status !== 'Anulada' && (
                  <button
                    type="button"
                    onClick={() => setPendingCancel(selectedSale)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Anular venta</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {selectedSale.status !== 'Anulada' && (
                  <button
                    type="button"
                    onClick={() => openEdit(selectedSale)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Editar venta</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedSale(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Sale SlideOver */}
      <SlideOverForm
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingSale(null);
        }}
        title={editingSale ? `Editar venta ${editingSale.code}` : 'Registrar nueva venta'}
        subtitle={
          editingSale
            ? 'Corrige los datos del pedido. Si está vinculado a un libro, el stock se ajustará.'
            : 'Selecciona un libro para descontar stock automáticamente o ingresa el monto manualmente.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div ref={bookPickerRef} className="relative">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Obra del inventario * (usa su precio de venta registrado)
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
                  setForm((f) => ({ ...f, bookId: '', total: '0.00' }));
                  setBookDropdownOpen(true);
                }}
                placeholder="Buscar libro, historieta o manga..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
              {bookQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setBookQuery('');
                    setForm((f) => ({ ...f, bookId: '', total: '0.00' }));
                  }}
                  aria-label="Limpiar obra"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {bookDropdownOpen && matchingBooks.length > 0 && (
              <ul className="erp-scroll absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                {matchingBooks.map((book) => (
                  <li key={book.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectBook(book)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{book.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {formatWorkSubLabel(book)} · Stock: {book.stock} u.
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-[#1E40AF]">
                        {formatCurrency(book.price)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {selectedBook && (
              <p className="mt-1 text-[11px] text-slate-500">
                P. venta registrado: <strong className="font-mono text-slate-800">{formatCurrency(selectedBook.price)}</strong> c/u · Stock: {selectedBook.stock} u.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nombre completo del cliente *
            </label>
            <input
              type="text"
              value={form.customer}
              onChange={(e) => setForm((f) => ({ ...f, customer: e.target.value }))}
              placeholder="Ej. María López Quispe"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">DNI (opcional)</label>
              <input
                type="text"
                maxLength={8}
                value={form.dni}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dni: e.target.value.replace(/\D/g, '') }))
                }
                placeholder="Ej. 72419832"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Fecha</label>
              <input
                type="text"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Canal de venta</label>
              <select
                value={form.channel}
                onChange={(e) =>
                  setForm((f) => ({ ...f, channel: e.target.value as SalesOrder['channel'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option value="Tienda física">Tienda física</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Web">Web</option>
                <option value="Referido">Referido</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Método de pago</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option>Efectivo</option>
                <option>Yape / Plin</option>
                <option>Tarjeta</option>
                <option>Transferencia</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Ejemplares *</label>
              <input
                type="number"
                min={1}
                step={1}
                value={form.itemsCount}
                onChange={(e) => {
                  const nextQty = e.target.value;
                  const qtyNum = Math.max(0, Math.floor(Number(nextQty) || 0));
                  setForm((f) => ({
                    ...f,
                    itemsCount: nextQty,
                    total: selectedBook ? (qtyNum * selectedBook.price).toFixed(2) : f.total,
                  }));
                }}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Total automático (S/)</label>
              <input
                type="text"
                readOnly
                value={
                  selectedBook
                    ? formatCurrency(Math.max(0, Math.floor(Number(form.itemsCount) || 0)) * selectedBook.price)
                    : 'S/ 0.00'
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-semibold text-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Estado</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as SalesOrder['status'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option value="Entregado">Entregado</option>
                <option value="En preparación">En preparación</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Facturado">Facturado</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Notas (opcional)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Observaciones o motivo de edición..."
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setEditingSale(null);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
            >
              {editingSale ? 'Guardar cambios' : 'Registrar venta'}
            </button>
          </div>
        </form>
      </SlideOverForm>

      <CancelSaleDialog
        open={Boolean(pendingCancel)}
        sale={pendingCancel}
        linkedBookTitle={pendingCancelBook?.title}
        onCancel={() => setPendingCancel(null)}
        onConfirm={confirmCancelSale}
      />
    </div>
  );
}

/* ============================================================================
 * CLIENTES
 * ==========================================================================*/
export interface ClientesViewProps {
  customers: Customer[];
  onAddCustomer: (customer: Customer) => void;
  onUpdateCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string) => void;
}

interface CustomerFormState {
  firstName: string;
  lastName: string;
  taxId: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  segment: Customer['segment'];
  creditLimit: string;
  balanceDue: string;
  status: Customer['status'];
}

export function ClientesView({
  customers,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
}: ClientesViewProps) {
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState('Todos');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Customer | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState<CustomerFormState>({
    firstName: '',
    lastName: '',
    taxId: '',
    phone: '',
    email: '',
    address: '',
    city: 'Lima',
    segment: 'Cliente frecuente',
    creditLimit: '0.00',
    balanceDue: '0.00',
    status: 'Activo',
  });

  useEffect(() => {
    if (!selectedCustomer) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCustomer(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedCustomer]);

  const openCreate = () => {
    setEditingCustomer(null);
    setFormError('');
    setForm({
      firstName: '',
      lastName: '',
      taxId: '',
      phone: '',
      email: '',
      address: '',
      city: 'Lima',
      segment: 'Cliente frecuente',
      creditLimit: '0.00',
      balanceDue: '0.00',
      status: 'Activo',
    });
    setDrawerOpen(true);
  };

  const openEdit = (customer: Customer) => {
    setSelectedCustomer(null);
    setEditingCustomer(customer);
    setFormError('');
    setForm({
      firstName: customer.firstName,
      lastName: customer.lastName,
      taxId: customer.taxId,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
      city: customer.city,
      segment: customer.segment,
      creditLimit: customer.creditLimit.toFixed(2),
      balanceDue: customer.balanceDue.toFixed(2),
      status: customer.status,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    if (!firstName || !lastName) {
      setFormError('Ingresa tanto el nombre como los apellidos del cliente.');
      return;
    }

    const fullName = `${firstName} ${lastName}`;
    const creditLimit = Math.max(0, Number(String(form.creditLimit).replace(',', '.')) || 0);
    const balanceDue = Math.max(0, Number(String(form.balanceDue).replace(',', '.')) || 0);

    if (editingCustomer) {
      const updated: Customer = {
        ...editingCustomer,
        name: fullName,
        firstName,
        lastName,
        contact: fullName,
        taxId: form.taxId.trim() || '—',
        phone: form.phone.trim() || '—',
        email: form.email.trim() || '—',
        address: form.address.trim() || '—',
        city: form.city.trim() || 'Lima',
        segment: form.segment,
        creditLimit: Number(creditLimit.toFixed(2)),
        balanceDue: Number(balanceDue.toFixed(2)),
        status: form.status,
      };
      onUpdateCustomer(updated);
      setFeedback({ type: 'success', message: `Datos de ${fullName} actualizados.` });
    } else {
      const created: Customer = {
        id: `cli-local-${Date.now()}`,
        name: fullName,
        firstName,
        lastName,
        contact: fullName,
        taxId: form.taxId.trim() || '—',
        phone: form.phone.trim() || '—',
        email: form.email.trim() || '—',
        address: form.address.trim() || '—',
        city: form.city.trim() || 'Lima',
        segment: form.segment,
        creditLimit: Number(creditLimit.toFixed(2)),
        balanceDue: Number(balanceDue.toFixed(2)),
        status: form.status,
        purchaseHistory: [],
      };
      onAddCustomer(created);
      setFeedback({ type: 'success', message: `Cliente ${fullName} registrado.` });
    }

    setDrawerOpen(false);
    setEditingCustomer(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    onDeleteCustomer(pendingDelete.id);
    if (selectedCustomer?.id === pendingDelete.id) setSelectedCustomer(null);
    setFeedback({ type: 'success', message: `Cliente ${pendingDelete.name} eliminado.` });
    setPendingDelete(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const mS = segment === 'Todos' || c.segment === segment;
      const mQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.firstName.toLowerCase().includes(q) ||
        c.lastName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.taxId.includes(q);
      return mS && mQ;
    });
  }, [customers, search, segment]);

  const totalPurchased = (c: Customer) =>
    c.purchaseHistory.reduce((acc, item) => acc + item.total, 0);

  const columns: ColumnDef<Customer>[] = [
    {
      key: 'name',
      header: 'Cliente',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.firstName} {r.lastName}</div>
          <div className="text-xs text-slate-500">{r.segment} · {r.city}</div>
        </div>
      ),
    },
    { key: 'taxId', header: 'DNI', render: (r) => <span className="font-mono text-xs text-slate-600">{r.taxId}</span> },
    {
      key: 'contact',
      header: 'Contacto',
      render: (r) => (
        <div>
          <div className="text-slate-800">{r.phone}</div>
          <div className="text-xs text-slate-500">{r.email}</div>
        </div>
      ),
    },
    { key: 'credit', header: 'Compras acum.', align: 'right', render: (r) => <span className="font-mono font-medium text-slate-900">{formatCurrency(totalPurchased(r))}</span> },
    {
      key: 'balance',
      header: 'Saldo pendiente',
      align: 'right',
      render: (r) => <span className={`font-mono font-medium ${r.balanceDue > 0 ? 'text-amber-700' : 'text-slate-700'}`}>{formatCurrency(r.balanceDue)}</span>,
    },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEdit(r);
            }}
            aria-label={`Editar cliente ${r.name}`}
            title="Editar cliente"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E40AF]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPendingDelete(r);
            }}
            aria-label={`Eliminar cliente ${r.name}`}
            title="Eliminar cliente"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Comercialización"
        title="Clientes"
        description="Registro de personas naturales y lectores habituales de PercyBooks. Haz clic en cualquier cliente para ver, editar o eliminar su ficha."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo cliente</span>
          </button>
        }
      />

      <FeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Clientes registrados (muestra)" value={String(customers.length)} context="Personas naturales" />
        <StatCard label="Clientes frecuentes" value={String(customers.filter((c) => c.segment === 'Cliente frecuente').length)} context="Datos de demostración" />
        <StatCard label="Saldo por cobrar total" value={formatCurrency(customers.reduce((s, c) => s + c.balanceDue, 0))} context="Pendientes en demostración" />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por nombre, apellido, DNI o ciudad..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          { value: 'Cliente frecuente', label: 'Frecuentes' },
          { value: 'Coleccionista', label: 'Coleccionistas' },
          { value: 'Estudiante', label: 'Estudiantes' },
          { value: 'Nuevo cliente', label: 'Nuevos' },
        ]}
        activeTab={segment}
        onTabChange={setSegment}
      />

      <DataTable
        columns={columns}
        rows={filtered}
        onRowClick={(row) => setSelectedCustomer(row)}
        footerSummary="Haz clic en un cliente para ver sus datos, editarlo o eliminarlo (demo)."
      />

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Datos de ${selectedCustomer.name}`}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Ficha del cliente · {selectedCustomer.segment} · Datos de demostración
                </p>
                <h2 className="mt-0.5 truncate text-lg font-semibold text-slate-900">
                  {selectedCustomer.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Cerrar ficha del cliente"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="erp-scroll flex-1 space-y-6 overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Nombre</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {selectedCustomer.firstName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Apellido</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {selectedCustomer.lastName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Teléfono</p>
                  <p className="mt-0.5 font-mono text-sm font-medium text-slate-900">
                    {selectedCustomer.phone}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Correo electrónico</p>
                  <p className="mt-0.5 break-all text-sm font-medium text-slate-900">
                    {selectedCustomer.email}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-500">Dirección</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {selectedCustomer.address} · {selectedCustomer.city}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">DNI</p>
                  <p className="mt-0.5 font-mono text-sm font-medium text-slate-900">
                    {selectedCustomer.taxId}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Estado de cuenta</p>
                  <div className="mt-0.5">
                    <StatusText
                      label={selectedCustomer.status}
                      tone={getStatusTone(selectedCustomer.status)}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-y border-slate-100 py-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Línea de crédito</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(selectedCustomer.creditLimit)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Saldo pendiente</p>
                  <p className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${selectedCustomer.balanceDue > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
                    {formatCurrency(selectedCustomer.balanceDue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Compras acumuladas (muestra)</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#1E40AF] tabular-nums">
                    {formatCurrency(totalPurchased(selectedCustomer))}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Historial de compras ({selectedCustomer.purchaseHistory.length})
                  </h3>
                  <span className="text-xs text-slate-500">Pedidos de demostración</span>
                </div>

                {selectedCustomer.purchaseHistory.length === 0 ? (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                    Sin pedidos registrados en esta vista de demostración.
                  </p>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="erp-scroll overflow-x-auto">
                      <table className="w-full min-w-[460px] border-collapse text-left">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/75">
                            <th className="px-4 py-2.5 text-xs font-semibold text-slate-600">Pedido</th>
                            <th className="px-4 py-2.5 text-xs font-semibold text-slate-600">Fecha</th>
                            <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">Ejemplares</th>
                            <th className="px-4 py-2.5 text-right text-xs font-semibold text-slate-600">Importe</th>
                            <th className="px-4 py-2.5 text-xs font-semibold text-slate-600">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedCustomer.purchaseHistory.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50/60">
                              <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-900">
                                {item.orderCode}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-600">{item.date}</td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700">
                                {formatNumber(item.itemsCount)}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-slate-900">
                                {formatCurrency(item.total)}
                              </td>
                              <td className="px-4 py-2.5">
                                <StatusText label={item.status} tone={getStatusTone(item.status)} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer with Edit & Delete */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setPendingDelete(selectedCustomer)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Eliminar cliente</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(selectedCustomer)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar cliente</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Customer SlideOver */}
      <SlideOverForm
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingCustomer(null);
        }}
        title={editingCustomer ? 'Editar cliente' : 'Registrar cliente'}
        subtitle={
          editingCustomer
            ? `Actualiza la ficha de ${editingCustomer.name}.`
            : 'Ficha para persona natural (se guarda en esta sesión).'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Nombre *</label>
              <input
                type="text"
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                placeholder="Ej. Lucía"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Apellidos *</label>
              <input
                type="text"
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                placeholder="Ej. Fernández Ramos"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">DNI</label>
              <input
                type="text"
                maxLength={8}
                value={form.taxId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, taxId: e.target.value.replace(/\D/g, '') }))
                }
                placeholder="Ej. 72419832"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Teléfono / WhatsApp</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+51 900 000 000"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Correo electrónico</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="nombre@correo.com"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Ciudad</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="Ej. Lima"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Dirección de entrega</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Av. / Calle, número, distrito"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo de cliente</label>
              <select
                value={form.segment}
                onChange={(e) =>
                  setForm((f) => ({ ...f, segment: e.target.value as Customer['segment'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option value="Cliente frecuente">Cliente frecuente</option>
                <option value="Nuevo cliente">Nuevo cliente</option>
                <option value="Coleccionista">Coleccionista</option>
                <option value="Estudiante">Estudiante</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Estado</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as Customer['status'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option value="Activo">Activo</option>
                <option value="En revisión">En revisión</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Línea de crédito (S/)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.creditLimit}
                onChange={(e) => setForm((f) => ({ ...f, creditLimit: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Saldo pendiente (S/)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.balanceDue}
                onChange={(e) => setForm((f) => ({ ...f, balanceDue: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setEditingCustomer(null);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
            >
              {editingCustomer ? 'Guardar cambios' : 'Registrar cliente'}
            </button>
          </div>
        </form>
      </SlideOverForm>

      <DeleteConfirmDialog
        open={Boolean(pendingDelete)}
        title="¿Eliminar este cliente?"
        description={
          pendingDelete
            ? `Se eliminará la ficha de ${pendingDelete.name} (DNI ${pendingDelete.taxId}). Esta acción no se puede deshacer en esta sesión.`
            : ''
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
