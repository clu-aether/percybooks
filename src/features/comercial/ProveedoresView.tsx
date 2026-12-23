import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  EDIT_WINDOW_EXPIRED_MESSAGE,
  canModifyRecord,
  getRemainingEditMinutes,
} from '../../lib/editWindow';
import type { Supplier, SupplierPersonType, UserRole } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText } from '../../components/ui/StatusText';
import { SlideOverForm } from '../../components/ui/SlideOverForm';

export interface ProveedoresViewProps {
  activeRole: UserRole;
  nowMs?: number;
  suppliers: Supplier[];
  onAddSupplier: (supplier: Supplier) => void;
  onUpdateSupplier: (supplier: Supplier) => { ok: boolean; error?: string };
  onDeleteSupplier: (id: string) => { ok: boolean; error?: string };
}

interface SupplierFormState {
  personType: SupplierPersonType;
  name: string;
  taxId: string;
  category: Supplier['category'];
  contact: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  paymentTerms: string;
  leadTimeDays: string;
  status: Supplier['status'];
  notes: string;
}

const DEFAULT_FORM: SupplierFormState = {
  personType: 'Persona jurídica',
  name: '',
  taxId: '',
  category: 'Editorial',
  contact: '',
  phone: '',
  email: '',
  address: '',
  city: 'Lima',
  paymentTerms: '30 días',
  leadTimeDays: '7',
  status: 'Activo',
  notes: '',
};

const CATEGORIES: Supplier['category'][] = [
  'Editorial',
  'Distribuidor mayorista',
  'Imprenta',
  'Logística',
  'Autor / Independiente',
];

const PAYMENT_TERMS = ['Contado', '7 días', '15 días', '30 días', '45 días', '60 días'];

function getSupplierStatusTone(status: Supplier['status']): 'positive' | 'warning' | 'neutral' {
  if (status === 'Activo') return 'positive';
  if (status === 'Homologación') return 'warning';
  return 'neutral';
}

export function ProveedoresView({
  activeRole,
  nowMs = Date.now(),
  suppliers,
  onAddSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
}: ProveedoresViewProps) {
  const canModifySupplier = (supplier: Supplier) =>
    canModifyRecord(activeRole, supplier.createdAt, nowMs);

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState('Todos');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Supplier | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<SupplierFormState>(DEFAULT_FORM);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
  };

  const openCreate = () => {
    setEditingSupplier(null);
    setForm(DEFAULT_FORM);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEdit = (supplier: Supplier) => {
    if (!canModifySupplier(supplier)) {
      showFeedback('error', EDIT_WINDOW_EXPIRED_MESSAGE);
      return;
    }
    setEditingSupplier(supplier);
    setSelectedSupplier(null);
    setForm({
      personType: supplier.personType,
      name: supplier.name,
      taxId: supplier.taxId,
      category: supplier.category,
      contact: supplier.contact,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      city: supplier.city,
      paymentTerms: supplier.paymentTerms,
      leadTimeDays: String(supplier.leadTimeDays),
      status: supplier.status,
      notes: supplier.notes ?? '',
    });
    setFormError('');
    setDrawerOpen(true);
  };

  const handlePersonTypeChange = (nextType: SupplierPersonType) => {
    setForm((prev) => {
      const expectedLength = nextType === 'Persona jurídica' ? 11 : 8;
      return {
        ...prev,
        personType: nextType,
        taxId: prev.taxId.replace(/\D/g, '').slice(0, expectedLength),
        category:
          nextType === 'Persona natural' && prev.category === 'Editorial'
            ? 'Autor / Independiente'
            : nextType === 'Persona jurídica' && prev.category === 'Autor / Independiente'
              ? 'Editorial'
              : prev.category,
      };
    });
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const cleanTaxId = form.taxId.replace(/\D/g, '');
    const isLegal = form.personType === 'Persona jurídica';
    const requiredLen = isLegal ? 11 : 8;
    const docLabel = isLegal ? 'RUC' : 'DNI';

    if (!trimmedName) {
      setFormError(
        isLegal ? 'Ingresa la razón social del proveedor.' : 'Ingresa los nombres y apellidos del proveedor.'
      );
      return;
    }

    if (cleanTaxId.length !== requiredLen) {
      setFormError(`El ${docLabel} debe tener exactamente ${requiredLen} dígitos.`);
      return;
    }

    const parsedLeadTime = Math.max(0, Math.floor(Number(form.leadTimeDays) || 0));
    const contactValue = form.contact.trim() || trimmedName;

    const payload: Supplier = {
      id: editingSupplier?.id ?? `sp-${Date.now()}`,
      personType: form.personType,
      name: trimmedName,
      documentType: isLegal ? 'RUC' : 'DNI',
      taxId: cleanTaxId,
      category: form.category,
      contact: contactValue,
      phone: form.phone.trim() || 'No registrado',
      email: form.email.trim() || 'No registrado',
      address: form.address.trim() || 'No registrada',
      city: form.city.trim() || 'Lima',
      paymentTerms: form.paymentTerms,
      leadTimeDays: parsedLeadTime,
      activeOrders: editingSupplier?.activeOrders ?? 0,
      status: form.status,
      notes: form.notes.trim() || undefined,
      createdAt: editingSupplier?.createdAt ?? Date.now(),
    };

    if (editingSupplier) {
      const result = onUpdateSupplier(payload);
      if (!result.ok) {
        setFormError(result.error ?? EDIT_WINDOW_EXPIRED_MESSAGE);
        return;
      }
      showFeedback('success', `Proveedor "${payload.name}" actualizado.`);
    } else {
      onAddSupplier(payload);
      showFeedback('success', `Proveedor "${payload.name}" registrado (${payload.personType}).`);
    }

    setDrawerOpen(false);
    setEditingSupplier(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const result = onDeleteSupplier(pendingDelete.id);
    if (!result.ok) {
      showFeedback('error', result.error ?? EDIT_WINDOW_EXPIRED_MESSAGE);
      setPendingDelete(null);
      return;
    }
    showFeedback('success', `Proveedor "${pendingDelete.name}" eliminado del directorio.`);
    if (selectedSupplier?.id === pendingDelete.id) {
      setSelectedSupplier(null);
    }
    setPendingDelete(null);
  };

  const legalCount = useMemo(
    () => suppliers.filter((s) => s.personType === 'Persona jurídica').length,
    [suppliers]
  );
  const naturalCount = useMemo(
    () => suppliers.filter((s) => s.personType === 'Persona natural').length,
    [suppliers]
  );
  const activeCount = useMemo(
    () => suppliers.filter((s) => s.status === 'Activo').length,
    [suppliers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      const matchTab =
        filterTab === 'Todos' ||
        s.personType === filterTab ||
        s.status === filterTab;
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.taxId.toLowerCase().includes(q) ||
        s.contact.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q);
      return matchTab && matchQuery;
    });
  }, [suppliers, search, filterTab]);

  const columns: ColumnDef<Supplier>[] = [
    {
      key: 'name',
      header: 'Proveedor',
      render: (r) => (
        <div className="min-w-[180px]">
          <div className="font-semibold text-slate-900">{r.name}</div>
          <div className="text-[11px] text-slate-500">
            {r.category} · {r.city}
          </div>
        </div>
      ),
    },
    {
      key: 'personType',
      header: 'Tipo',
      render: (r) => (
        <StatusText
          label={r.personType}
          tone={r.personType === 'Persona jurídica' ? 'info' : 'neutral'}
        />
      ),
    },
    {
      key: 'taxId',
      header: 'Documento',
      render: (r) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">
          {r.documentType} {r.taxId}
        </span>
      ),
    },
    {
      key: 'contact',
      header: 'Contacto',
      render: (r) => (
        <div>
          <div className="text-sm text-slate-800">{r.contact}</div>
          <div className="text-[11px] text-slate-500">{r.phone}</div>
        </div>
      ),
    },
    {
      key: 'terms',
      header: 'Pago / Entrega',
      render: (r) => (
        <div>
          <div className="text-xs font-medium text-slate-800">{r.paymentTerms}</div>
          <div className="text-[11px] text-slate-500">{r.leadTimeDays} días est.</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (r) => (
        <StatusText label={r.status} tone={getSupplierStatusTone(r.status)} />
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (r) => {
        const editable = canModifySupplier(r);
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              disabled={!editable}
              onClick={(e) => {
                e.stopPropagation();
                openEdit(r);
              }}
              aria-label={`Editar proveedor ${r.name}`}
              title={editable ? 'Editar proveedor' : 'Plazo de 10 min vencido · Solo Administración o Gerencia'}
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
              aria-label={`Eliminar proveedor ${r.name}`}
              title={editable ? 'Eliminar proveedor' : 'Plazo de 10 min vencido · Solo Administración o Gerencia'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  const isLegalForm = form.personType === 'Persona jurídica';

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Comercial · Personas naturales y jurídicas"
        title="Proveedores"
        description="Directorio unificado de editoriales, distribuidores, imprentas y autores independientes (RUC o DNI)."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo proveedor</span>
          </button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total proveedores"
          value={String(suppliers.length)}
          context="Registrados en el directorio"
          onClick={() => setFilterTab('Todos')}
        />
        <StatCard
          label="Personas jurídicas"
          value={String(legalCount)}
          context="Empresas y editoriales (RUC)"
          onClick={() => setFilterTab('Persona jurídica')}
        />
        <StatCard
          label="Personas naturales"
          value={String(naturalCount)}
          context="Autores e independientes (DNI)"
          onClick={() => setFilterTab('Persona natural')}
        />
        <StatCard
          label="Proveedores activos"
          value={String(activeCount)}
          context="Listos para órdenes de compra"
          onClick={() => setFilterTab('Activo')}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por razón social, nombre, RUC, DNI, contacto o ciudad..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          { value: 'Persona jurídica', label: `Jurídicas (${legalCount})` },
          { value: 'Persona natural', label: `Naturales (${naturalCount})` },
          { value: 'Activo', label: 'Activos' },
          { value: 'Homologación', label: 'Homologación' },
          { value: 'Inactivo', label: 'Inactivos' },
        ]}
        activeTab={filterTab}
        onTabChange={setFilterTab}
      />

      <DataTable
        columns={columns}
        rows={filtered}
        onRowClick={(r) => setSelectedSupplier(r)}
        emptyTitle="Sin proveedores encontrados"
        emptyDescription="Prueba otro término de búsqueda o registra un nuevo proveedor persona natural o jurídica."
        footerSummary={
          filtered.length > 0
            ? `Mostrando ${filtered.length} de ${suppliers.length} proveedores.`
            : undefined
        }
      />

      {/* Detail modal */}
      {selectedSupplier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          onClick={() => setSelectedSupplier(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-detail-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {selectedSupplier.personType} · {selectedSupplier.category}
                </p>
                <h2
                  id="supplier-detail-title"
                  className="mt-0.5 truncate text-lg font-bold text-slate-900"
                >
                  {selectedSupplier.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                aria-label="Cerrar detalle de proveedor"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 p-6 text-sm">
              <div>
                <p className="text-xs text-slate-500">{selectedSupplier.documentType}</p>
                <p className="mt-0.5 font-mono font-medium text-slate-900">
                  {selectedSupplier.taxId}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Estado</p>
                <div className="mt-0.5">
                  <StatusText
                    label={selectedSupplier.status}
                    tone={getSupplierStatusTone(selectedSupplier.status)}
                  />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  {selectedSupplier.personType === 'Persona jurídica'
                    ? 'Contacto / Representante'
                    : 'Contacto'}
                </p>
                <p className="mt-0.5 font-medium text-slate-900">{selectedSupplier.contact}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Teléfono</p>
                <p className="mt-0.5 text-slate-900">{selectedSupplier.phone}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-500">Correo electrónico</p>
                <p className="mt-0.5 text-slate-900">{selectedSupplier.email}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-500">Dirección</p>
                <p className="mt-0.5 text-slate-900">
                  {selectedSupplier.address} · {selectedSupplier.city}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Condición de pago</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedSupplier.paymentTerms}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Entrega estimada</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {selectedSupplier.leadTimeDays} días
                </p>
              </div>
              {selectedSupplier.notes && (
                <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-xs text-slate-500">Notas</p>
                  <p className="mt-0.5 text-xs text-slate-700">{selectedSupplier.notes}</p>
                </div>
              )}
              {activeRole === 'ventas' && (
                <div className="col-span-2">
                  <p className="text-[11px] text-slate-500">
                    {canModifySupplier(selectedSupplier)
                      ? `Editable por ${getRemainingEditMinutes(selectedSupplier.createdAt, nowMs)} min más.`
                      : 'Plazo de 10 min vencido · Solo Administración o Gerencia pueden editar o eliminar.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                disabled={!canModifySupplier(selectedSupplier)}
                onClick={() => openEdit(selectedSupplier)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                disabled={!canModifySupplier(selectedSupplier)}
                onClick={() => setPendingDelete(selectedSupplier)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setPendingDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">Eliminar proveedor</h3>
            <p className="mt-2 text-sm text-slate-600">
              ¿Seguro que deseas eliminar a <span className="font-semibold text-slate-900">{pendingDelete.name}</span> del directorio de proveedores?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit drawer */}
      <SlideOverForm
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingSupplier(null);
        }}
        title={editingSupplier ? 'Editar proveedor' : 'Nuevo proveedor'}
        subtitle="Registra proveedores como persona jurídica (RUC) o persona natural (DNI)."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Tipo de persona selector */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Tipo de proveedor *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Persona jurídica', 'Persona natural'] as SupplierPersonType[]).map((type) => {
                const active = form.personType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handlePersonTypeChange(type)}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1E40AF] bg-[#1E40AF]/5 text-[#1E40AF]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {type === 'Persona jurídica' ? (
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <User className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{type}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isLegalForm ? 'Razón social *' : 'Nombres y apellidos *'}
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={
                isLegalForm ? 'Ej. Editorial Planeta Perú S.A.C.' : 'Ej. Juan Pérez Gómez'
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isLegalForm ? 'RUC (11 dígitos) *' : 'DNI (8 dígitos) *'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={isLegalForm ? 11 : 8}
                value={form.taxId}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    taxId: e.target.value
                      .replace(/\D/g, '')
                      .slice(0, isLegalForm ? 11 : 8),
                  }))
                }
                placeholder={isLegalForm ? 'Ej. 20198451230' : 'Ej. 43891204'}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Categoría</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as Supplier['category'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isLegalForm ? 'Persona de contacto' : 'Contacto alternativo (opcional)'}
              </label>
              <input
                type="text"
                value={form.contact}
                onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
                placeholder={isLegalForm ? 'Ej. Beatriz Salcedo' : 'Opcional'}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Teléfono</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="Ej. +51 994 210 101"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Correo electrónico
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="Ej. ventas@editorial.pe"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Dirección</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Av. / Jr. / Calle y número"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Ciudad</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="Lima"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Condición de pago
              </label>
              <select
                value={form.paymentTerms}
                onChange={(e) => setForm((f) => ({ ...f, paymentTerms: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                {PAYMENT_TERMS.map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Entrega (días)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={form.leadTimeDays}
                onChange={(e) => setForm((f) => ({ ...f, leadTimeDays: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Estado</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as Supplier['status'] }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              >
                <option value="Activo">Activo</option>
                <option value="Homologación">Homologación</option>
                <option value="Inactivo">Inactivo</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Notas (opcional)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Ej. Obras o líneas editoriales que suministra, horarios de despacho..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setEditingSupplier(null);
              }}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] cursor-pointer"
            >
              {editingSupplier ? 'Guardar cambios' : 'Registrar proveedor'}
            </button>
          </div>
        </form>
      </SlideOverForm>
    </div>
  );
}
