import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { ROLES } from '../../config/navigation';
import {
  formatCurrency,
  formatDateLabel,
  formatDateWithTime,
  formatNumber,
  formatTimeLabel,
} from '../../lib/formatters';
import {
  EDIT_WINDOW_EXPIRED_MESSAGE,
  canModifyRecord,
  getRemainingEditMinutes,
} from '../../lib/editWindow';
import type {
  Book,
  Customer,
  PurchaseOrder,
  SaleChangeRequest,
  SalesOrder,
  Supplier,
  UserRole,
} from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';
import { SlideOverForm } from '../../components/ui/SlideOverForm';
import { SaleConfirmModal } from '../../components/ui/SaleConfirmModal';
import type { SaleConfirmSummary } from '../../components/ui/SaleConfirmModal';
import { RejectRequestModal, SaleRequestModal } from './SaleRequestModals';

function todayLabel(): string {
  return formatDateLabel();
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
  activeRole: UserRole;
  nowMs?: number;
  books: Book[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  onAddPurchase: (order: PurchaseOrder) => void;
  onUpdatePurchase: (order: PurchaseOrder) => { ok: boolean; error?: string };
  onDeletePurchase: (id: string) => { ok: boolean; error?: string };
}

interface PurchaseFormState {
  code: string;
  bookId: string;
  supplier: string;
  date: string;
  time: string;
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
  activeRole,
  nowMs = Date.now(),
  books,
  suppliers,
  purchases,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
}: ComprasViewProps) {
  const canModifyPurchase = (order: PurchaseOrder) =>
    canModifyRecord(activeRole, order.createdAt, nowMs);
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
    supplier: suppliers[0]?.name ?? '',
    date: todayLabel(),
    time: formatTimeLabel(),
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
      time: formatTimeLabel(),
      expectedDate: addDaysLabel(7),
      itemsCount: '10',
      total: '0.00',
      status: 'Borrador',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (order: PurchaseOrder) => {
    if (!canModifyRecord(activeRole, order.createdAt, Date.now())) {
      setFeedback({ type: 'error', message: EDIT_WINDOW_EXPIRED_MESSAGE });
      return;
    }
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
      time: order.time ?? formatTimeLabel(),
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
      if (!canModifyRecord(activeRole, editingOrder.createdAt, Date.now())) {
        setFormError(EDIT_WINDOW_EXPIRED_MESSAGE);
        return;
      }
      const updated: PurchaseOrder = {
        ...editingOrder,
        code,
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        unitCost,
        supplier,
        date: form.date.trim() || editingOrder.date,
        time: form.time.trim() || editingOrder.time || formatTimeLabel(),
        expectedDate: form.expectedDate.trim() || editingOrder.expectedDate,
        itemsCount,
        total: computedTotal,
        status: form.status,
        notes: form.notes.trim() || undefined,
      };
      const res = onUpdatePurchase(updated);
      if (!res.ok) {
        setFormError(res.error ?? 'No se pudo actualizar la orden.');
        return;
      }
      setFeedback({ type: 'success', message: `Orden de compra ${updated.code} actualizada.` });
    } else {
      const createdAt = Date.now();
      const created: PurchaseOrder = {
        id: `po-local-${createdAt}`,
        code,
        bookId: selectedBook.id,
        bookTitle: selectedBook.title,
        unitCost,
        supplier,
        date: form.date.trim() || todayLabel(),
        time: form.time.trim() || formatTimeLabel(new Date(createdAt)),
        expectedDate: form.expectedDate.trim() || addDaysLabel(7),
        itemsCount,
        total: computedTotal,
        status: form.status,
        notes: form.notes.trim() || undefined,
        createdAt,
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
    if (!canModifyRecord(activeRole, pendingDelete.createdAt, Date.now())) {
      setPendingDelete(null);
      setFeedback({ type: 'error', message: EDIT_WINDOW_EXPIRED_MESSAGE });
      return;
    }
    const res = onDeletePurchase(pendingDelete.id);
    if (!res.ok) {
      setPendingDelete(null);
      setFeedback({ type: 'error', message: res.error ?? 'No se pudo eliminar la orden.' });
      return;
    }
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
    {
      key: 'date',
      header: 'Fecha y hora',
      className: 'whitespace-nowrap',
      render: (r) => (
        <div>
          <div className="font-mono text-xs text-slate-700 tabular-nums">{r.date}</div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
            {r.time || '—'} · ETA {r.expectedDate}
          </div>
        </div>
      ),
    },
    { key: 'items', header: 'Ejemp.', align: 'right', render: (r) => <span className="font-mono">{formatNumber(r.itemsCount)}</span> },
    { key: 'total', header: 'Total', align: 'right', render: (r) => <span className="font-mono font-medium text-slate-900">{formatCurrency(r.total)}</span> },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => {
        const editable = canModifyPurchase(r);
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              disabled={!editable}
              onClick={(e) => {
                e.stopPropagation();
                openEdit(r);
              }}
              aria-label={`Editar orden ${r.code}`}
              title={editable ? 'Editar orden' : 'Plazo de 10 min vencido · Solo Administración o Gerencia'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!editable}
              onClick={(e) => {
                e.stopPropagation();
                setPendingDelete(r);
              }}
              aria-label={`Eliminar orden ${r.code}`}
              title={editable ? 'Eliminar orden' : 'Plazo de 10 min vencido · Solo Administración o Gerencia'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      },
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
                      <p className="text-xs text-slate-500">Fecha y hora de emisión</p>
                      <p className="mt-0.5 font-mono text-xs font-medium text-slate-900 tabular-nums">
                        {formatDateWithTime(selectedOrder.date, selectedOrder.time)}
                      </p>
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
              <div className="flex flex-col gap-1">
                {activeRole === 'ventas' && (
                  <p className="text-[11px] text-slate-500">
                    {canModifyPurchase(selectedOrder)
                      ? `Editable por ${getRemainingEditMinutes(selectedOrder.createdAt, nowMs)} min más.`
                      : 'Plazo de 10 min vencido · Solo Administración o Gerencia.'}
                  </p>
                )}
                <button
                  type="button"
                  disabled={!canModifyPurchase(selectedOrder)}
                  title={!canModifyPurchase(selectedOrder) ? 'Plazo de 10 min vencido · Solo Administración o Gerencia' : undefined}
                  onClick={() => setPendingDelete(selectedOrder)}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canModifyPurchase(selectedOrder)}
                  title={!canModifyPurchase(selectedOrder) ? 'Plazo de 10 min vencido · Solo Administración o Gerencia' : undefined}
                  onClick={() => openEdit(selectedOrder)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-45"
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
              {suppliers.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
              <label className="mb-1 block text-xs font-medium text-slate-700">Hora</label>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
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
  nowMs?: number;
  books: Book[];
  salesOrders: SalesOrder[];
  saleRequests: SaleChangeRequest[];
  onRegisterSale: (payload: {
    bookId: string;
    quantity: number;
    customer: string;
    dni?: string;
    channel: SalesOrder['channel'];
    paymentMethod?: string;
    status?: SalesOrder['status'];
    notes?: string;
    date?: string;
    time?: string;
  }) => { ok: boolean; error?: string; orderCode?: string; remainingStock?: number };
  onAddManualSale: (order: SalesOrder) => void;
  onUpdateSale: (order: SalesOrder, reason?: string) => { ok: boolean; error?: string };
  onCancelSale: (
    id: string,
    reason: string
  ) => { ok: boolean; error?: string; restoredUnits?: number; bookTitle?: string };
  onCreateSaleRequest: (payload: {
    saleId: string;
    type: 'edit' | 'cancel';
    reason: string;
    proposedBookId?: string;
    proposedItemsCount?: number;
    proposedPaymentMethod?: string;
  }) => { ok: boolean; error?: string };
  onApproveSaleRequest: (requestId: string) => { ok: boolean; error?: string };
  onRejectSaleRequest: (requestId: string, reason: string) => { ok: boolean; error?: string };
}

interface SaleFormState {
  bookId: string;
  customer: string;
  dni: string;
  channel: SalesOrder['channel'];
  paymentMethod: string;
  date: string;
  time: string;
  itemsCount: string;
  total: string;
  status: SalesOrder['status'];
  notes: string;
}

export function VentasView({
  activeRole,
  nowMs = Date.now(),
  books,
  salesOrders,
  saleRequests,
  onRegisterSale,
  onUpdateSale,
  onCancelSale,
  onCreateSaleRequest,
  onApproveSaleRequest,
  onRejectSaleRequest,
}: VentasViewProps) {
  const isApprover = activeRole === 'admin' || activeRole === 'gerencia';
  const currentUserName = ROLES[activeRole].userName;
  const isOwnSale = (sale: SalesOrder) => sale.seller === currentUserName;
  const hasPendingRequest = (saleId: string) =>
    saleRequests.some((r) => r.saleId === saleId && r.status === 'Pendiente');

  const canDirectEditSale = (sale: SalesOrder) => {
    if (sale.status === 'Anulada') return false;
    if (isApprover) return true;
    return isOwnSale(sale) && canModifyRecord(activeRole, sale.createdAt, nowMs);
  };
  const canRequestChangeOnSale = (sale: SalesOrder) => {
    if (sale.status === 'Anulada' || hasPendingRequest(sale.id)) return false;
    return isOwnSale(sale);
  };

  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('Todos');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<SalesOrder | null>(null);
  const [editReason, setEditReason] = useState('');
  const [selectedSale, setSelectedSale] = useState<SalesOrder | null>(null);
  const [pendingCancel, setPendingCancel] = useState<SalesOrder | null>(null);
  const [requestModal, setRequestModal] = useState<{
    sale: SalesOrder;
    mode: 'edit' | 'cancel';
  } | null>(null);
  const [rejectingRequest, setRejectingRequest] = useState<SaleChangeRequest | null>(null);
  const [pendingSaleConfirm, setPendingSaleConfirm] = useState<{
    payload: Parameters<VentasViewProps['onRegisterSale']>[0];
    summary: SaleConfirmSummary;
  } | null>(null);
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
    time: formatTimeLabel(),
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

  const isSameOriginalBook = Boolean(
    editingSale && editingSale.bookId && selectedBook && selectedBook.id === editingSale.bookId
  );

  const effectiveUnitPrice = useMemo(() => {
    if (!selectedBook) return 0;
    if (editingSale && editingSale.bookId && selectedBook.id === editingSale.bookId) {
      if (editingSale.unitPrice !== undefined) return editingSale.unitPrice;
      if (editingSale.itemsCount > 0) {
        return Number((editingSale.total / editingSale.itemsCount).toFixed(2));
      }
    }
    return selectedBook.price;
  }, [editingSale, selectedBook]);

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
      time: formatTimeLabel(),
      itemsCount: '1',
      total: '0.00',
      status: 'Entregado',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (sale: SalesOrder) => {
    if (sale.status === 'Anulada') return;
    if (!isApprover && !isOwnSale(sale)) {
      setFeedback({ type: 'error', message: 'Solo puedes editar tus propias ventas.' });
      return;
    }
    if (!canModifyRecord(activeRole, sale.createdAt, Date.now())) {
      setFeedback({ type: 'error', message: EDIT_WINDOW_EXPIRED_MESSAGE });
      return;
    }
    setSelectedSale(null);
    setEditingSale(sale);
    setEditReason('');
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
      time: sale.time ?? formatTimeLabel(),
      itemsCount: String(sale.itemsCount),
      total: sale.total.toFixed(2),
      status: sale.status,
      notes: sale.notes ?? '',
    });
    setDrawerOpen(true);
  };

  const handleSelectBook = (book: Book) => {
    const qty = Math.max(1, Math.floor(Number(form.itemsCount) || 1));
    const unitPrice =
      editingSale && editingSale.bookId && book.id === editingSale.bookId
        ? editingSale.unitPrice !== undefined
          ? editingSale.unitPrice
          : editingSale.itemsCount > 0
            ? Number((editingSale.total / editingSale.itemsCount).toFixed(2))
            : book.price
        : book.price;
    setForm((f) => ({
      ...f,
      bookId: book.id,
      total: (qty * unitPrice).toFixed(2),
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

    const computedTotal = Number((qty * effectiveUnitPrice).toFixed(2));

    if (editingSale) {
      if (!isApprover && !isOwnSale(editingSale)) {
        setFormError('Solo puedes editar tus propias ventas.');
        return;
      }
      if (!canModifyRecord(activeRole, editingSale.createdAt, Date.now())) {
        setFormError(EDIT_WINDOW_EXPIRED_MESSAGE);
        return;
      }
      if (activeRole === 'ventas' && !editReason.trim()) {
        setFormError('Debes indicar el motivo de la edición.');
        return;
      }
      const nextPayload: SalesOrder =
        activeRole === 'ventas'
          ? {
              ...editingSale,
              customer,
              dni,
              notes: form.notes.trim() || undefined,
            }
          : {
              ...editingSale,
              bookId: selectedBook.id,
              bookTitle: isSameOriginalBook
                ? editingSale.bookTitle ?? selectedBook.title
                : selectedBook.title,
              unitPrice: effectiveUnitPrice,
              customer,
              dni,
              channel: form.channel,
              paymentMethod: form.paymentMethod,
              date: form.date.trim() || editingSale.date,
              time: form.time.trim() || editingSale.time || formatTimeLabel(),
              itemsCount: qty,
              total: computedTotal,
              status: form.status,
              notes: form.notes.trim() || undefined,
            };

      const result = onUpdateSale(nextPayload, editReason.trim() || undefined);
      if (!result.ok) {
        setFormError(result.error ?? 'No se pudo actualizar la venta.');
        return;
      }
      setFeedback({ type: 'success', message: `Venta ${editingSale.code} actualizada.` });
      setDrawerOpen(false);
      setEditingSale(null);
      setEditReason('');
      return;
    }

    if (qty > selectedBook.stock) {
      setFormError(
        `No se puede registrar la venta porque el stock no coincide con la cantidad vendida (stock disponible: ${selectedBook.stock} u., cantidad ingresada: ${qty} u.).`
      );
      return;
    }

    const payload: Parameters<VentasViewProps['onRegisterSale']>[0] = {
      bookId: selectedBook.id,
      quantity: qty,
      customer,
      dni,
      channel: form.channel,
      paymentMethod: form.paymentMethod,
      status: form.status,
      notes: form.notes.trim() || undefined,
      date: form.date.trim() || undefined,
      time: form.time.trim() || undefined,
    };

    setPendingSaleConfirm({
      payload,
      summary: {
        bookTitle: selectedBook.title,
        unitPrice: selectedBook.price,
        quantity: qty,
        currentStock: selectedBook.stock,
        customer,
        dni,
        channel: form.channel,
        paymentMethod: form.paymentMethod,
        date: form.date.trim() || todayLabel(),
        time: form.time.trim() || formatTimeLabel(),
        notes: form.notes.trim() || undefined,
      },
    });
  };

  const handleConfirmNewSale = () => {
    if (!pendingSaleConfirm) return;
    const { payload, summary } = pendingSaleConfirm;
    const result = onRegisterSale(payload);
    setPendingSaleConfirm(null);
    if (!result.ok) {
      setFormError(result.error ?? 'No se pudo registrar la venta.');
      return;
    }
    setFeedback({
      type: 'success',
      message: `Venta ${result.orderCode} registrada para "${summary.bookTitle}" (${result.remainingStock} u. restantes).`,
    });
    setDrawerOpen(false);
  };

  const confirmCancelSale = (reason: string): { ok: boolean; error?: string } => {
    if (!pendingCancel) return { ok: false, error: 'No hay venta seleccionada.' };
    if (!isApprover) {
      return {
        ok: false,
        error:
          'El rol Ventas no puede anular ventas directamente. Envía una solicitud de aprobación a Administración o Gerencia.',
      };
    }
    if (!canModifyRecord(activeRole, pendingCancel.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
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

  const handleRequestSubmit = (payload: Parameters<VentasViewProps['onCreateSaleRequest']>[0]) => {
    const res = onCreateSaleRequest(payload);
    if (res.ok) {
      setSelectedSale(null);
      setDrawerOpen(false);
      setEditingSale(null);
      setFeedback({
        type: 'success',
        message: 'Solicitud enviada. Queda pendiente de aprobación por Administración o Gerencia.',
      });
    }
    return res;
  };

  const handleApproveRequest = (req: SaleChangeRequest) => {
    const res = onApproveSaleRequest(req.id);
    if (!res.ok) {
      setFeedback({ type: 'error', message: res.error ?? 'No se pudo aprobar la solicitud.' });
      return;
    }
    setFeedback({
      type: 'success',
      message: `Solicitud sobre ${req.saleCode} aprobada y registrada en el Historial.`,
    });
  };

  const handleConfirmRejectRequest = (reason: string) => {
    if (!rejectingRequest) return { ok: false, error: 'No hay solicitud seleccionada.' };
    const res = onRejectSaleRequest(rejectingRequest.id, reason);
    if (res.ok) {
      setFeedback({
        type: 'success',
        message: `Solicitud sobre ${rejectingRequest.saleCode} rechazada.`,
      });
      setRejectingRequest(null);
    }
    return res;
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
    {
      key: 'date',
      header: 'Fecha y hora',
      className: 'whitespace-nowrap',
      render: (r) => (
        <div>
          <div className="font-mono text-xs text-slate-700 tabular-nums">{r.date}</div>
          <div className="font-mono text-[11px] text-slate-500 tabular-nums">{r.time || '—'}</div>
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
      render: (r: SalesOrder) => {
        const directEditable = canDirectEditSale(r);
        const own = isOwnSale(r);
        const withinWindow = canModifyRecord(activeRole, r.createdAt, nowMs);
        const pendingReq = hasPendingRequest(r.id);
        const remainingMins =
          activeRole === 'ventas' && directEditable
            ? getRemainingEditMinutes(r.createdAt, nowMs)
            : null;
        return (
          <div className="inline-flex items-center justify-end gap-1">
            {r.status !== 'Anulada' ? (
              <>
                <button
                  type="button"
                  disabled={!directEditable}
                  onClick={(e) => {
                    e.stopPropagation();
                    openEdit(r);
                  }}
                  aria-label={`Editar venta ${r.code}`}
                  title={
                    directEditable
                      ? remainingMins !== null
                        ? `Editar nombre, DNI o notas (${remainingMins} min restantes)`
                        : 'Editar venta'
                      : !own
                        ? 'Solo puedes editar tus propias ventas'
                        : 'Plazo de 10 min vencido · Solicita aprobación a Administración o Gerencia'
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {isApprover ? (
                  <button
                    type="button"
                    disabled={!withinWindow}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingCancel(r);
                    }}
                    aria-label={`Anular venta ${r.code}`}
                    title={withinWindow ? 'Anular venta' : 'Solo Administración o Gerencia'}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!own || pendingReq}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRequestModal({ sale: r, mode: 'cancel' });
                    }}
                    aria-label={`Solicitar aprobación para ${r.code}`}
                    title={
                      !own
                        ? 'Solo puedes solicitar cambios en tus propias ventas'
                        : pendingReq
                          ? 'Ya tiene una solicitud pendiente'
                          : 'Solicitar cambio o anulación a Administración o Gerencia'
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-amber-50 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            ) : (
              <span className="text-[11px] text-slate-400">Conservada</span>
            )}
          </div>
        );
      },
    },
  ];

  const visibleRequests = isApprover
    ? saleRequests
    : saleRequests.filter((r) => r.requestedBy === currentUserName);
  const pendingRequestsCount = visibleRequests.filter((r) => r.status === 'Pendiente').length;
  const activeSales = salesOrders.filter((o) => o.status !== 'Anulada');
  const voidedCount = salesOrders.length - activeSales.length;
  const todaySales = activeSales.reduce((sum, o) => sum + o.total, 0);
  const avgTicket = activeSales.length > 0 ? todaySales / activeSales.length : 0;
  const prepCount = activeSales.filter((o) => o.status === 'En preparación' || o.status === 'Pendiente').length;
  const pendingCancelBook = pendingCancel?.bookId
    ? books.find((b) => b.id === pendingCancel.bookId)
    : undefined;

  const requestColumns: ColumnDef<SaleChangeRequest>[] = [
    {
      key: 'requestedAt',
      header: 'Fecha y hora',
      className: 'whitespace-nowrap',
      render: (r) => <span className="font-mono text-xs text-slate-700 tabular-nums">{r.requestedAt}</span>,
    },
    {
      key: 'saleCode',
      header: 'Pedido / Tipo',
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{r.saleCode}</div>
          <div className="text-[11px] text-slate-500">
            {r.type === 'cancel' ? 'Anulación' : 'Cambio libro/cant./pago'}
          </div>
        </div>
      ),
    },
    {
      key: 'requestedBy',
      header: 'Solicitado por',
      render: (r) => <span className="text-xs font-medium text-slate-900">{r.requestedBy}</span>,
    },
    {
      key: 'detail',
      header: 'Detalle y motivo',
      render: (r) => (
        <div className="max-w-[300px] whitespace-normal text-xs leading-relaxed">
          <p className="text-slate-500">De: {r.previousSummary}</p>
          <p className="font-medium text-slate-900">A: {r.proposedSummary}</p>
          <p className="mt-0.5 text-slate-600">Motivo: {r.reason}</p>
          {r.rejectionReason && (
            <p className="mt-0.5 text-red-700">Rechazo: {r.rejectionReason}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado / Revisión',
      render: (r) => (
        <div>
          <StatusText
            label={r.status}
            tone={
              r.status === 'Aprobada'
                ? 'positive'
                : r.status === 'Rechazada'
                  ? 'danger'
                  : 'warning'
            }
          />
          {r.reviewedBy && (
            <div className="mt-0.5 text-[11px] text-slate-500">
              {r.reviewedBy} ({r.reviewedByRoleLabel})
            </div>
          )}
        </div>
      ),
    },
    ...(isApprover
      ? [
          {
            key: 'actions',
            header: 'Decisión',
            align: 'right' as const,
            render: (r: SaleChangeRequest) =>
              r.status === 'Pendiente' ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApproveRequest(r)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Aprobar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectingRequest(r)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Rechazar</span>
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">Revisada</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Comercialización"
        title="Ventas y pedidos"
        description={
          activeRole === 'ventas'
            ? 'Registra ventas confirmando el resumen. Puedes editar nombre, DNI y notas de tus propias ventas durante 10 minutos con motivo; para cambios mayores o anulaciones envía una solicitud.'
            : 'Registra, edita, anula ventas y aprueba o rechaza solicitudes del equipo de ventas dejando constancia en el Historial.'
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
        <StatCard
          label={pendingRequestsCount > 0 ? 'Solicitudes pendientes' : 'Pedidos por atender'}
          value={String(pendingRequestsCount > 0 ? pendingRequestsCount : prepCount)}
          context={
            pendingRequestsCount > 0
              ? 'Esperando aprobación de Admin o Gerencia'
              : 'Pendientes y en preparación'
          }
          onClick={pendingRequestsCount > 0 ? () => setChannel('Solicitudes') : undefined}
        />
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
          { value: 'Referido', label: 'Referido' },
          {
            value: 'Anuladas',
            label: voidedCount > 0 ? `Anuladas (${voidedCount})` : 'Anuladas',
          },
          {
            value: 'Solicitudes',
            label:
              pendingRequestsCount > 0
                ? `Solicitudes (${pendingRequestsCount})`
                : `Solicitudes (${visibleRequests.length})`,
          },
        ]}
        activeTab={channel}
        onTabChange={setChannel}
      />

      {channel === 'Solicitudes' ? (
        <DataTable
          columns={requestColumns}
          rows={visibleRequests}
          emptyTitle="Sin solicitudes registradas"
          emptyDescription="Cuando el rol Ventas solicite cambiar un libro, cantidad, forma de pago o anular una venta, aparecerá aquí para su aprobación."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          onRowClick={(row) => setSelectedSale(row)}
          footerSummary={
            activeRole === 'ventas'
              ? 'En tus propias ventas puedes editar nombre, DNI y notas durante 10 min indicando motivo. Para otros cambios o anular, envía una solicitud.'
              : 'Haz clic en una venta para ver detalles, editarla o anularla dejando registrado el motivo.'
          }
        />
      )}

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
                      <p className="text-xs text-slate-500">Fecha y hora</p>
                      <p className="mt-0.5 font-mono text-xs text-slate-900 tabular-nums">
                        {formatDateWithTime(selectedSale.date, selectedSale.time)}
                      </p>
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
                    {selectedSale.seller && (
                      <div className="col-span-2">
                        <p className="text-xs text-slate-500">Vendedor</p>
                        <p className="mt-0.5 text-slate-900">{selectedSale.seller}</p>
                      </div>
                    )}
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
              <div className="flex flex-col gap-1">
                {selectedSale.status !== 'Anulada' && (
                  isApprover ? (
                    <button
                      type="button"
                      onClick={() => setPendingCancel(selectedSale)}
                      className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Anular venta</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canRequestChangeOnSale(selectedSale)}
                      title={
                        !isOwnSale(selectedSale)
                          ? 'Solo puedes enviar solicitudes sobre tus propias ventas'
                          : hasPendingRequest(selectedSale.id)
                            ? 'Ya existe una solicitud pendiente para esta venta'
                            : 'Solicitar aprobación de cambio o anulación'
                      }
                      onClick={() =>
                        setRequestModal({ sale: selectedSale, mode: 'cancel' })
                      }
                      className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {hasPendingRequest(selectedSale.id)
                          ? 'Solicitud pendiente'
                          : 'Solicitar cambio / anulación'}
                      </span>
                    </button>
                  )
                )}
                {activeRole === 'ventas' && selectedSale.status !== 'Anulada' && (
                  <span className="text-[11px] text-slate-500">
                    {!isOwnSale(selectedSale)
                      ? 'Esta venta pertenece a otro usuario.'
                      : canDirectEditSale(selectedSale)
                        ? `Nombre, DNI y notas editables por ${getRemainingEditMinutes(selectedSale.createdAt, nowMs)} min más.`
                        : 'Plazo de 10 min vencido para edición directa.'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {selectedSale.status !== 'Anulada' && (
                  <button
                    type="button"
                    disabled={!canDirectEditSale(selectedSale)}
                    title={
                      !canDirectEditSale(selectedSale)
                        ? !isOwnSale(selectedSale)
                          ? 'Solo puedes editar tus propias ventas'
                          : 'Plazo de 10 min vencido · Solicita aprobación a Administración o Gerencia'
                        : undefined
                    }
                    onClick={() => openEdit(selectedSale)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{activeRole === 'ventas' ? 'Editar datos' : 'Editar venta'}</span>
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
      {(() => {
        const isSellerRestrictedEdit = Boolean(editingSale && activeRole === 'ventas');
        return (
          <SlideOverForm
            open={drawerOpen}
            onClose={() => {
              setDrawerOpen(false);
              setEditingSale(null);
              setEditReason('');
            }}
            title={
              editingSale
                ? isSellerRestrictedEdit
                  ? `Editar datos · ${editingSale.code}`
                  : `Editar venta ${editingSale.code}`
                : 'Registrar nueva venta'
            }
            subtitle={
              isSellerRestrictedEdit
                ? 'Solo puedes modificar nombre, DNI y notas indicando el motivo. Para cambiar libro, cantidad o pago solicita aprobación.'
                : editingSale
                  ? 'Corrige los datos del pedido. Si está vinculado a un libro, el stock se ajustará.'
                  : 'Selecciona una obra del inventario. Verás un resumen para confirmar antes de registrar.'
            }
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {isSellerRestrictedEdit && editingSale && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-900">
                  <span>¿Necesitas cambiar libro, cantidad, pago o anular?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setRequestModal({ sale: editingSale, mode: 'edit' });
                    }}
                    className="shrink-0 font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                  >
                    Solicitar aprobación
                  </button>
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
                    disabled={isSellerRestrictedEdit}
                    value={bookQuery}
                    onFocus={() => setBookDropdownOpen(true)}
                    onChange={(e) => {
                      setBookQuery(e.target.value);
                      setForm((f) => ({ ...f, bookId: '', total: '0.00' }));
                      setBookDropdownOpen(true);
                    }}
                    placeholder="Buscar libro, historieta o manga..."
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                  />
                  {bookQuery && !isSellerRestrictedEdit && (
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
                {bookDropdownOpen && !isSellerRestrictedEdit && matchingBooks.length > 0 && (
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
                    {isSameOriginalBook ? 'Precio original conservado: ' : 'P. venta registrado: '}
                    <strong className="font-mono text-slate-800">{formatCurrency(effectiveUnitPrice)}</strong> c/u · Stock: {selectedBook.stock} u.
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                    disabled={isSellerRestrictedEdit}
                    value={form.date}
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Hora</label>
                  <input
                    type="time"
                    disabled={isSellerRestrictedEdit}
                    value={form.time}
                    onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Canal de venta</label>
                  <select
                    disabled={isSellerRestrictedEdit}
                    value={form.channel}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, channel: e.target.value as SalesOrder['channel'] }))
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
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
                    disabled={isSellerRestrictedEdit}
                    value={form.paymentMethod}
                    onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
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
                    disabled={isSellerRestrictedEdit}
                    value={form.itemsCount}
                    onChange={(e) => {
                      const nextQty = e.target.value;
                      const qtyNum = Math.max(0, Math.floor(Number(nextQty) || 0));
                      setForm((f) => ({
                        ...f,
                        itemsCount: nextQty,
                        total: selectedBook ? (qtyNum * effectiveUnitPrice).toFixed(2) : f.total,
                      }));
                    }}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Total automático (S/)</label>
                  <input
                    type="text"
                    readOnly
                    value={
                      selectedBook
                        ? formatCurrency(Math.max(0, Math.floor(Number(form.itemsCount) || 0)) * effectiveUnitPrice)
                        : 'S/ 0.00'
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-semibold text-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Estado</label>
                  <select
                    disabled={isSellerRestrictedEdit}
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as SalesOrder['status'] }))
                    }
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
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
                  placeholder="Observaciones de la venta..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
                />
              </div>

              {editingSale && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Motivo de la edición {isSellerRestrictedEdit ? '*' : '(opcional)'}
                  </label>
                  <textarea
                    rows={2}
                    required={isSellerRestrictedEdit}
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Ej. Corrección de error al digitar el nombre o DNI del cliente..."
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setEditingSale(null);
                    setEditReason('');
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                >
                  {editingSale ? 'Guardar cambios' : 'Revisar y confirmar'}
                </button>
              </div>
            </form>
          </SlideOverForm>
        );
      })()}

      <SaleConfirmModal
        open={Boolean(pendingSaleConfirm)}
        summary={pendingSaleConfirm?.summary ?? null}
        onCancel={() => setPendingSaleConfirm(null)}
        onConfirm={handleConfirmNewSale}
      />

      <CancelSaleDialog
        open={Boolean(pendingCancel)}
        sale={pendingCancel}
        linkedBookTitle={pendingCancelBook?.title}
        onCancel={() => setPendingCancel(null)}
        onConfirm={confirmCancelSale}
      />

      <SaleRequestModal
        open={Boolean(requestModal)}
        sale={requestModal?.sale ?? null}
        initialMode={requestModal?.mode ?? 'edit'}
        books={books}
        onClose={() => setRequestModal(null)}
        onSubmit={handleRequestSubmit}
      />

      <RejectRequestModal
        open={Boolean(rejectingRequest)}
        saleCode={rejectingRequest?.saleCode ?? ''}
        onCancel={() => setRejectingRequest(null)}
        onConfirm={handleConfirmRejectRequest}
      />
    </div>
  );
}

/* ============================================================================
 * CLIENTES
 * ==========================================================================*/
export interface ClientesViewProps {
  activeRole: UserRole;
  nowMs?: number;
  customers: Customer[];
  onAddCustomer: (customer: Customer) => void;
  onUpdateCustomer: (customer: Customer) => { ok: boolean; error?: string };
  onDeleteCustomer: (id: string) => { ok: boolean; error?: string };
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
  activeRole,
  nowMs = Date.now(),
  customers,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
}: ClientesViewProps) {
  const canModifyCustomer = (customer: Customer) =>
    canModifyRecord(activeRole, customer.createdAt, nowMs);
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
    if (!canModifyRecord(activeRole, customer.createdAt, Date.now())) {
      setFeedback({ type: 'error', message: EDIT_WINDOW_EXPIRED_MESSAGE });
      return;
    }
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
      if (!canModifyRecord(activeRole, editingCustomer.createdAt, Date.now())) {
        setFormError(EDIT_WINDOW_EXPIRED_MESSAGE);
        return;
      }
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
      const res = onUpdateCustomer(updated);
      if (!res.ok) {
        setFormError(res.error ?? 'No se pudo actualizar el cliente.');
        return;
      }
      setFeedback({ type: 'success', message: `Datos de ${fullName} actualizados.` });
    } else {
      const createdAt = Date.now();
      const created: Customer = {
        id: `cli-local-${createdAt}`,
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
        createdAt,
      };
      onAddCustomer(created);
      setFeedback({ type: 'success', message: `Cliente ${fullName} registrado.` });
    }

    setDrawerOpen(false);
    setEditingCustomer(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (!canModifyRecord(activeRole, pendingDelete.createdAt, Date.now())) {
      setPendingDelete(null);
      setFeedback({ type: 'error', message: EDIT_WINDOW_EXPIRED_MESSAGE });
      return;
    }
    const res = onDeleteCustomer(pendingDelete.id);
    if (!res.ok) {
      setPendingDelete(null);
      setFeedback({
        type: 'error',
        message: res.error ?? 'No se pudo eliminar el cliente.',
      });
      return;
    }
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
      align: 'right' as const,
      render: (r: Customer) => {
        const editable = canModifyCustomer(r);
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              disabled={!editable}
              onClick={(e) => {
                e.stopPropagation();
                openEdit(r);
              }}
              aria-label={`Editar cliente ${r.name}`}
              title={
                editable
                  ? activeRole === 'ventas'
                    ? `Editar cliente (${getRemainingEditMinutes(r.createdAt, nowMs)} min restantes)`
                    : 'Editar cliente'
                  : 'Plazo de 10 min vencido · Solo Administración o Gerencia'
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!editable}
              onClick={(e) => {
                e.stopPropagation();
                setPendingDelete(r);
              }}
              aria-label={`Eliminar cliente ${r.name}`}
              title={
                editable
                  ? activeRole === 'ventas'
                    ? `Eliminar / deshacer cliente (${getRemainingEditMinutes(r.createdAt, nowMs)} min restantes)`
                    : 'Eliminar cliente'
                  : 'Plazo de 10 min vencido · Solo Administración o Gerencia'
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Comercialización"
        title="Clientes"
        description={
          activeRole === 'ventas'
            ? 'Registro de personas naturales y lectores habituales de PercyBooks. Puedes editar o eliminar clientes recién creados durante los primeros 10 minutos.'
            : 'Registro de personas naturales y lectores habituales de PercyBooks. Haz clic en cualquier cliente para ver, editar o eliminar su ficha.'
        }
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
        footerSummary={
          activeRole === 'ventas'
            ? 'Haz clic en un cliente para ver sus datos. Puedes editar o eliminar clientes recién creados durante los primeros 10 minutos.'
            : 'Haz clic en un cliente para ver sus datos, editarlo o eliminarlo (demo).'
        }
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
                            <th className="px-4 py-2.5 text-xs font-semibold text-slate-600">Fecha y hora</th>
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
                              <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-slate-600 tabular-nums">
                                {formatDateWithTime(item.date, item.time)}
                              </td>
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
              <div className="flex flex-col gap-1">
                {activeRole === 'ventas' && (
                  <p className="text-[11px] text-slate-500">
                    {canModifyCustomer(selectedCustomer)
                      ? `Editable por ${getRemainingEditMinutes(selectedCustomer.createdAt, nowMs)} min más.`
                      : 'Plazo de 10 min vencido · Solo Administración o Gerencia.'}
                  </p>
                )}
                <button
                  type="button"
                  disabled={!canModifyCustomer(selectedCustomer)}
                  title={!canModifyCustomer(selectedCustomer) ? 'Plazo de 10 min vencido · Solo Administración o Gerencia' : undefined}
                  onClick={() => setPendingDelete(selectedCustomer)}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar cliente</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canModifyCustomer(selectedCustomer)}
                  title={!canModifyCustomer(selectedCustomer) ? 'Plazo de 10 min vencido · Solo Administración o Gerencia' : undefined}
                  onClick={() => openEdit(selectedCustomer)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editar cliente</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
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
