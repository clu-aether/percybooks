import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import {
  DEMO_SALES_DAILY,
  DEMO_SALES_MONTHLY,
  DEMO_TOP_BOOKS,
} from '../../data/demoData';
import { formatCurrency, formatDateWithTime, formatNumber } from '../../lib/formatters';
import type { Book, ModuleId, SalesOrder } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';
import { BookCover } from '../../components/ui/BookCover';

export interface DashboardViewProps {
  books: Book[];
  salesOrders: SalesOrder[];
  onNavigate: (module: ModuleId) => void;
  onOpenInventoryFilter: (tab: string) => void;
}

export function DashboardView({
  books,
  salesOrders,
  onNavigate,
  onOpenInventoryFilter,
}: DashboardViewProps) {
  const [period, setPeriod] = useState<'mensual' | 'diario'>('mensual');
  const chartData = period === 'mensual' ? DEMO_SALES_MONTHLY : DEMO_SALES_DAILY;

  const lowStockBooks = books.filter((b) => !b.hidden && b.stock <= b.minStock);
  const pendingCount = salesOrders.filter(
    (o) =>
      o.status !== 'Anulada' &&
      (o.status === 'Pendiente' || o.status === 'En preparación')
  ).length;

  const orderColumns: ColumnDef<SalesOrder>[] = [
    {
      key: 'code',
      header: 'Pedido',
      render: (row) => <span className="font-mono text-xs font-medium text-slate-900">{row.code}</span>,
    },
    {
      key: 'customer',
      header: 'Cliente',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.customer}</div>
          <div className="text-xs text-slate-500 tabular-nums">{row.channel} · {formatDateWithTime(row.date, row.time)}</div>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Ejemplares',
      align: 'right',
      render: (row) => <span className="font-mono text-xs">{formatNumber(row.itemsCount)}</span>,
    },
    {
      key: 'total',
      header: 'Importe',
      align: 'right',
      render: (row) => <span className="font-mono font-medium text-slate-900">{formatCurrency(row.total)}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (row) => <StatusText label={row.status} tone={getStatusTone(row.status)} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Resumen ejecutivo · Datos de demostración"
        title="Dashboard comercial"
        description="Panorámica de ventas, pedidos, inventario crítico y cobranza de PercyBooks."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('ventas')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] whitespace-nowrap"
          >
            <span>Ver pedidos</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        }
      />

      {/* 6 exact requested KPI cards */}
      <section aria-label="Indicadores principales">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            label="Ventas del día"
            value={formatCurrency(4250)}
            context="14 pedidos registrados (demo)"
            trend={{ value: '+8.4%', direction: 'up' }}
            onClick={() => onNavigate('ventas')}
          />
          <StatCard
            label="Ventas del mes"
            value={formatCurrency(48200)}
            context="164 pedidos en diciembre (demo)"
            trend={{ value: '+12.1%', direction: 'up' }}
            onClick={() => onNavigate('reportes')}
          />
          <StatCard
            label="Pedidos pendientes"
            value={String(pendingCount)}
            context="Pendientes y en preparación (demo)"
            onClick={() => onNavigate('ventas')}
          />
          <StatCard
            label="Productos con stock bajo"
            value={String(lowStockBooks.length)}
            context="Incluye libros agotados activos"
            trend={{ value: 'Revisar', direction: 'down' }}
            onClick={() => onOpenInventoryFilter('Stock crítico')}
          />
          <StatCard
            label="Cuentas por cobrar"
            value={formatCurrency(15890)}
            context="2 documentos vencidos (demo)"
            onClick={() => onNavigate('cuentas-por-cobrar')}
          />
          <StatCard
            label="Clientes nuevos"
            value="9"
            context="Registrados en el mes actual (demo)"
            trend={{ value: '+3 vs nov.', direction: 'up' }}
            onClick={() => onNavigate('clientes')}
          />
        </div>
      </section>

      {/* Commercial Charts */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Evolución de ventas</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Facturación estimada de demostración expresada en soles (PEN)
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPeriod('mensual')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  period === 'mensual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mensual
              </button>
              <button
                type="button"
                onClick={() => setPeriod('diario')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  period === 'diario'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Últimos 7 días
              </button>
            </div>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="percySalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E40AF" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#1E40AF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `S/${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Ventas (demo)']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E5E7EB',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="ventas"
                  stroke="#1E40AF"
                  strokeWidth={2}
                  fill="url(#percySalesFill)"
                  activeDot={{ r: 4, fill: '#1E40AF', strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="mb-5 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Libros más vendidos</h2>
              <p className="mt-0.5 text-xs text-slate-500">Unidades desplazadas en el período demo</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('catalogo')}
              className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
            >
              Catálogo
            </button>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={DEMO_TOP_BOOKS}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="title"
                  width={136}
                  tick={{ fill: '#334155', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${formatNumber(Number(value ?? 0))} ejemplares`, 'Ventas (demo)']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E5E7EB',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="units" fill="#0F172A" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Operational Tables */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Pedidos recientes</h2>
            <button
              type="button"
              onClick={() => onNavigate('ventas')}
              className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
            >
              Ver todos
            </button>
          </div>
          <DataTable
            columns={orderColumns}
            rows={salesOrders.slice(0, 6)}
            onRowClick={() => onNavigate('ventas')}
            footerSummary={`Mostrando ${Math.min(6, salesOrders.length)} pedidos recientes.`}
          />
        </div>

        <div className="space-y-3 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Alertas de stock bajo</h2>
            <button
              type="button"
              onClick={() => onNavigate('catalogo')}
              className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
            >
              Ir a inventario
            </button>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {lowStockBooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenInventoryFilter('Stock crítico')}
                className="flex w-full items-center gap-3.5 p-4 text-left transition-colors hover:bg-slate-50"
              >
                <BookCover
                  title={book.title}
                  author={book.author}
                  coverUrl={book.coverUrl}
                  spineColor={book.spineColor}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-slate-900">{book.title}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {book.author} · Mín. {book.minStock}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {book.stock}
                  </p>
                  <StatusText label={book.status} tone={getStatusTone(book.status)} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
