import { useState } from 'react';
import { MessageSquare, Sparkles, Clock } from 'lucide-react';
import { DEMO_SHIPMENTS } from '../../data/demoData';
import { formatDateWithTime } from '../../lib/formatters';
import type { Shipment } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';

export function LogisticaView() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Todos');

  const filtered = DEMO_SHIPMENTS.filter((s) => {
    const mS = status === 'Todos' || s.status === status;
    const q = search.trim().toLowerCase();
    const mQ =
      !q ||
      s.trackingCode.toLowerCase().includes(q) ||
      s.customer.toLowerCase().includes(q) ||
      s.destination.toLowerCase().includes(q);
    return mS && mQ;
  });

  const columns: ColumnDef<Shipment>[] = [
    {
      key: 'tracking',
      header: 'Guía / Pedido',
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-medium text-slate-900">{r.trackingCode}</div>
          <div className="font-mono text-[11px] text-slate-500">{r.orderCode}</div>
        </div>
      ),
    },
    { key: 'customer', header: 'Destinatario', render: (r) => <span className="font-medium text-slate-900">{r.customer}</span> },
    { key: 'dest', header: 'Destino / Operador', render: (r) => (<div><div>{r.destination}</div><div className="text-xs text-slate-500">{r.carrier}</div></div>) },
    { key: 'packages', header: 'Cajas', align: 'right', render: (r) => <span className="font-mono">{r.packages}</span> },
    { key: 'dates', header: 'Despacho / ETA', render: (r) => <div className="whitespace-nowrap"><div className="font-mono text-xs text-slate-700 tabular-nums">{formatDateWithTime(r.dispatchDate, r.time)}</div><div className="text-[11px] text-slate-500">ETA: {r.eta}</div></div> },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Distribución y canales"
        title="Logística y despachos"
        description="Control de entregas locales e interprovinciales con seguimiento por guía y transportista."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Despachos programados" value="1" context="Salida prevista desde Almacén Central" />
        <StatCard label="Envíos en ruta" value="1" context="Seguimiento activo (demo)" />
        <StatCard label="Entregados esta semana" value="1" context="Con conformidad registrada (demo)" />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por guía, destino o cliente..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          { value: 'Despacho programado', label: 'Programados' },
          { value: 'En ruta', label: 'En ruta' },
          { value: 'Entregado', label: 'Entregados' },
        ]}
        activeTab={status}
        onTabChange={setStatus}
      />

      <DataTable columns={columns} rows={filtered} footerSummary="Registros de logística de demostración." />
    </div>
  );
}

export function WhatsAppView() {
  return (
    <div className="space-y-6">
      <PageHeader
        meta="Distribución y canales · Integración pendiente"
        title="Mensajes de WhatsApp"
        description="Estructura visual reservada para la futura bandeja de atención y seguimiento de pedidos."
      />

      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="max-w-2xl">
            <h2 className="text-base font-semibold text-slate-900">
              Integración de WhatsApp Business no habilitada en esta etapa
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Tal como fue solicitado, este módulo no realiza conexiones externas ni envía mensajes. Su vista está preparada para conectarse en una fase posterior mediante webhook seguro del lado servidor.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 md:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">1. Bandeja centralizada</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Asignación de conversaciones a ejecutivos del equipo de ventas según cartera de clientes.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">2. Plantillas de seguimiento</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Notificaciones de cotización enviada, confirmación de pedido y guía de despacho.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">3. Historial en ficha cliente</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Vinculación directa de cada hilo con el cliente y pedido almacenados en Supabase.
            </p>
          </div>
        </div>
      </div>

      {/* Static structural preview mockup */}
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12">
        <div className="border-b border-slate-200 p-4 lg:col-span-4 lg:border-b-0 lg:border-r">
          <p className="text-xs font-semibold text-slate-700">Lista de conversaciones (estructura)</p>
          <div className="mt-3 space-y-2">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="rounded-lg border border-dashed border-slate-200 p-3">
                <div className="h-3 w-32 rounded bg-slate-100" />
                <div className="mt-2 h-2.5 w-48 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center p-10 text-center lg:col-span-8">
          <Clock className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-800">Sin canal conectado</p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Cuando autorices la integración con la API oficial de WhatsApp, los mensajes reales aparecerán aquí.
          </p>
        </div>
      </div>
    </div>
  );
}

export function InteligenciaIAView() {
  return (
    <div className="space-y-6">
      <PageHeader
        meta="Distribución y canales · Integración pendiente"
        title="Inteligencia artificial"
        description="Espacio preparado para la futura capa analítica de rotación editorial y proyección de stock."
      />

      <div className="rounded-xl border border-slate-200 bg-white p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="max-w-2xl">
            <h2 className="text-base font-semibold text-slate-900">
              Integración con Gemini pendiente para una siguiente fase
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              No se realizan llamadas a modelos de IA ni se muestran respuestas simuladas en esta primera etapa. La interfaz queda estructurada para incorporar consultas analíticas seguras cuando existan datos reales en Supabase.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Sugerencia de reposición</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Estimación de cantidades a pedir por editorial según velocidad histórica de venta.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Consultas de gerencia</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Resúmenes ejecutivos sobre categorías de mayor margen y estacionalidad escolar.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Detección de mora temprana</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Priorización semanal de cuentas por cobrar basada en historial de pago real.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
