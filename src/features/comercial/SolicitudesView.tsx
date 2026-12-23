import { useMemo, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, X } from 'lucide-react';
import { ROLES } from '../../config/navigation';
import type { SaleChangeRequest, UserRole } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText } from '../../components/ui/StatusText';
import { RejectRequestModal } from './SaleRequestModals';

export interface SolicitudesViewProps {
  activeRole: UserRole;
  saleRequests: SaleChangeRequest[];
  onApproveSaleRequest: (requestId: string) => { ok: boolean; error?: string };
  onRejectSaleRequest: (requestId: string, reason: string) => { ok: boolean; error?: string };
}

export function SolicitudesView({
  activeRole,
  saleRequests,
  onApproveSaleRequest,
  onRejectSaleRequest,
}: SolicitudesViewProps) {
  const isApprover = activeRole === 'admin' || activeRole === 'gerencia';
  const currentUserName = ROLES[activeRole].userName;

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('Todas');
  const [rejectingRequest, setRejectingRequest] = useState<SaleChangeRequest | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const visibleRequests = useMemo(
    () =>
      isApprover
        ? saleRequests
        : saleRequests.filter((r) => r.requestedBy === currentUserName),
    [isApprover, saleRequests, currentUserName]
  );

  const pendingCount = useMemo(
    () => visibleRequests.filter((r) => r.status === 'Pendiente').length,
    [visibleRequests]
  );
  const approvedCount = useMemo(
    () => visibleRequests.filter((r) => r.status === 'Aprobada').length,
    [visibleRequests]
  );
  const rejectedCount = useMemo(
    () => visibleRequests.filter((r) => r.status === 'Rechazada').length,
    [visibleRequests]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleRequests.filter((r) => {
      const matchStatus = statusTab === 'Todas' || r.status === statusTab;
      const matchQuery =
        !q ||
        r.saleCode.toLowerCase().includes(q) ||
        r.requestedBy.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.previousSummary.toLowerCase().includes(q) ||
        r.proposedSummary.toLowerCase().includes(q) ||
        (r.reviewedBy ?? '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [visibleRequests, search, statusTab]);

  const handleApprove = (req: SaleChangeRequest) => {
    if (!isApprover) {
      setFeedback({
        type: 'error',
        message: 'Solo Administración o Gerencia pueden aprobar solicitudes.',
      });
      return;
    }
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

  const handleConfirmReject = (reason: string) => {
    if (!rejectingRequest) return { ok: false, error: 'No hay solicitud seleccionada.' };
    if (!isApprover) {
      return {
        ok: false,
        error: 'Solo Administración o Gerencia pueden rechazar solicitudes.',
      };
    }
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

  const columns: ColumnDef<SaleChangeRequest>[] = [
    {
      key: 'requestedAt',
      header: 'Fecha y hora',
      className: 'whitespace-nowrap',
      render: (r) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">{r.requestedAt}</span>
      ),
    },
    {
      key: 'saleCode',
      header: 'Pedido / Tipo',
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900">{r.saleCode}</div>
          <div className="text-[11px] text-slate-500">
            {r.type === 'cancel' ? 'Anulación de venta' : 'Cambio libro / cant. / pago'}
          </div>
        </div>
      ),
    },
    {
      key: 'requestedBy',
      header: 'Solicitado por',
      render: (r) => (
        <span className="text-xs font-medium text-slate-900">{r.requestedBy}</span>
      ),
    },
    {
      key: 'detail',
      header: 'Detalle y motivo',
      render: (r) => (
        <div className="max-w-[320px] whitespace-normal text-xs leading-relaxed">
          <p className="text-slate-500">De: {r.previousSummary}</p>
          <p className="font-medium text-slate-900">A: {r.proposedSummary}</p>
          <p className="mt-0.5 text-slate-600">Motivo: {r.reason}</p>
          {r.rejectionReason && (
            <p className="mt-0.5 text-red-700">Motivo de rechazo: {r.rejectionReason}</p>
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
          {r.reviewedAt && (
            <div className="font-mono text-[10px] text-slate-400 tabular-nums">
              {r.reviewedAt}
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
                    onClick={() => handleApprove(r)}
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
        meta={isApprover ? 'Comercialización · Aprobaciones' : 'Comercialización · Mis solicitudes'}
        title="Solicitudes"
        description={
          isApprover
            ? 'Revisa, acepta o rechaza las solicitudes de cambio de libro, cantidad, forma de pago o anulación enviadas por el equipo de ventas. Toda decisión queda en el Historial.'
            : 'Consulta el estado de tus solicitudes de cambio o anulación de ventas enviadas a Administración o Gerencia.'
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
            className="rounded p-0.5 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Pendientes"
          value={String(pendingCount)}
          context={isApprover ? 'Esperando tu decisión' : 'En revisión por Admin o Gerencia'}
          onClick={() => setStatusTab('Pendiente')}
        />
        <StatCard
          label="Aprobadas"
          value={String(approvedCount)}
          context="Cambios aplicados y auditados"
          onClick={() => setStatusTab('Aprobada')}
        />
        <StatCard
          label="Rechazadas"
          value={String(rejectedCount)}
          context="Ventas conservadas sin cambios"
          onClick={() => setStatusTab('Rechazada')}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por pedido, vendedor, motivo o aprobador..."
        tabs={[
          { value: 'Todas', label: `Todas (${visibleRequests.length})` },
          { value: 'Pendiente', label: `Pendientes (${pendingCount})` },
          { value: 'Aprobada', label: `Aprobadas (${approvedCount})` },
          { value: 'Rechazada', label: `Rechazadas (${rejectedCount})` },
        ]}
        activeTab={statusTab}
        onTabChange={setStatusTab}
      />

      <DataTable
        columns={columns}
        rows={filtered}
        emptyTitle="Sin solicitudes para mostrar"
        emptyDescription={
          isApprover
            ? 'Cuando un vendedor solicite cambiar un libro, cantidad, forma de pago o anular una venta, aparecerá aquí para aceptarla o rechazarla.'
            : 'Cuando solicites un cambio mayor o la anulación de una venta desde la sección Ventas, podrás seguir su estado aquí.'
        }
        footerSummary={
          filtered.length > 0
            ? `Mostrando ${filtered.length} de ${visibleRequests.length} solicitudes.`
            : undefined
        }
      />

      <RejectRequestModal
        open={Boolean(rejectingRequest)}
        saleCode={rejectingRequest?.saleCode ?? ''}
        onCancel={() => setRejectingRequest(null)}
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}
