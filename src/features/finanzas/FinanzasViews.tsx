import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DEMO_CASHFLOW_CHART,
  DEMO_FINANCE_MOVEMENTS,
  DEMO_INVOICES,
  DEMO_RECEIVABLES,
} from '../../data/demoData';
import { formatCurrency, formatDateWithTime } from '../../lib/formatters';
import type { FinanceMovement, InvoiceRecord, Receivable } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';

export function FinanzasView() {
  const columns: ColumnDef<FinanceMovement>[] = [
    { key: 'date', header: 'Fecha y hora', className: 'whitespace-nowrap', render: (r) => <span className="font-mono text-xs text-slate-600 tabular-nums">{formatDateWithTime(r.date, r.time)}</span> },
    {
      key: 'concept',
      header: 'Concepto',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.concept}</div>
          <div className="text-xs text-slate-500">{r.category} · {r.account}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (r) => <StatusText label={r.type} tone={r.type === 'Ingreso' ? 'positive' : 'danger'} />,
    },
    {
      key: 'amount',
      header: 'Monto',
      align: 'right',
      render: (r) => (
        <span className={`font-mono font-semibold ${r.type === 'Ingreso' ? 'text-emerald-700' : 'text-slate-900'}`}>
          {r.type === 'Ingreso' ? '+' : '-'}{formatCurrency(r.amount)}
        </span>
      ),
    },
    { key: 'status', header: 'Conciliación', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Finanzas y fiscal"
        title="Finanzas y tesorería"
        description="Seguimiento visual de flujo de caja, ingresos por cobranza y egresos operativos."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Saldo disponible (demo)" value={formatCurrency(38420)} context="Bancos y caja operativa" />
        <StatCard label="Ingresos del mes" value={formatCurrency(44600)} context="Ventas cobradas en diciembre" />
        <StatCard label="Egresos del mes" value={formatCurrency(28400)} context="Editoriales, logística y operación" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Flujo de caja semestral (demo)</h2>
          <p className="text-xs text-slate-500">Comparativa mensual entre ingresos y egresos en soles (PEN)</p>
        </div>
        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={DEMO_CASHFLOW_CHART} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `S/${Math.round(v / 1000)}k`} />
              <Tooltip
                formatter={(value, name) => [formatCurrency(Number(value ?? 0)), name === 'ingresos' ? 'Ingresos' : 'Egresos']}
                contentStyle={{ borderRadius: '10px', border: '1px solid #E5E7EB', fontSize: '12px' }}
              />
              <Bar dataKey="ingresos" fill="#1E40AF" radius={[4, 4, 0, 0]} barSize={20} />
              <Bar dataKey="egresos" fill="#94A3B8" radius={[4, 4, 0, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <DataTable columns={columns} rows={DEMO_FINANCE_MOVEMENTS} footerSummary="Movimientos financieros ilustrativos." />
    </div>
  );
}

export function CuentasPorCobrarView() {
  const [status, setStatus] = useState('Todas');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_RECEIVABLES.filter((r) => {
      const mS = status === 'Todas' || r.status === status;
      const mQ = !q || r.customer.toLowerCase().includes(q) || r.invoiceCode.toLowerCase().includes(q);
      return mS && mQ;
    });
  }, [status, search]);

  const columns: ColumnDef<Receivable>[] = [
    { key: 'invoice', header: 'Comprobante', render: (r) => <span className="font-mono text-xs font-medium text-slate-900">{r.invoiceCode}</span> },
    { key: 'customer', header: 'Cliente', render: (r) => <span className="font-medium text-slate-900">{r.customer}</span> },
    { key: 'dates', header: 'Emisión / Vence', render: (r) => <div className="whitespace-nowrap"><div className="font-mono text-xs text-slate-700 tabular-nums">{formatDateWithTime(r.issueDate, r.time)}</div><div className="text-[11px] text-slate-500">Vence: {r.dueDate}</div></div> },
    { key: 'overdue', header: 'Mora', align: 'right', render: (r) => <span className={`font-mono text-xs ${r.daysOverdue > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'}`}>{r.daysOverdue} d.</span> },
    { key: 'pending', header: 'Saldo pendiente', align: 'right', render: (r) => <span className="font-mono font-semibold text-slate-900">{formatCurrency(r.pendingAmount)}</span> },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Finanzas y fiscal"
        title="Cuentas por cobrar"
        description="Control de antigüedad de cartera, vencimientos y saldos pendientes de clientes."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total por cobrar" value={formatCurrency(15890)} context="4 documentos activos (demo)" />
        <StatCard label="Cartera vencida" value={formatCurrency(6060)} context="2 facturas con mora" />
        <StatCard label="Por vencer" value={formatCurrency(9830)} context="Dentro de plazo pactado" />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por cliente o factura..."
        tabs={[
          { value: 'Todas', label: 'Todas' },
          { value: 'Vencido', label: 'Vencidas' },
          { value: 'Por vencer', label: 'Por vencer' },
          { value: 'Cobro parcial', label: 'Cobro parcial' },
        ]}
        activeTab={status}
        onTabChange={setStatus}
      />

      <DataTable columns={columns} rows={filtered} footerSummary="Cartera de demostración sin integración bancaria." />
    </div>
  );
}

export function ComprobantesView() {
  const [search, setSearch] = useState('');
  const [docType, setDocType] = useState('Todos');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_INVOICES.filter((inv) => {
      const mT = docType === 'Todos' || inv.type === docType;
      const mQ = !q || inv.number.toLowerCase().includes(q) || inv.customer.toLowerCase().includes(q);
      return mT && mQ;
    });
  }, [search, docType]);

  const columns: ColumnDef<InvoiceRecord>[] = [
    { key: 'number', header: 'Serie y número', render: (r) => <span className="font-mono text-xs font-medium text-slate-900">{r.number}</span> },
    { key: 'type', header: 'Tipo', render: (r) => r.type },
    {
      key: 'customer',
      header: 'Receptor',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900">{r.customer}</div>
          <div className="font-mono text-xs text-slate-500">{r.taxId}</div>
        </div>
      ),
    },
    { key: 'date', header: 'Emisión y hora', className: 'whitespace-nowrap', render: (r) => <span className="font-mono text-xs text-slate-600 tabular-nums">{formatDateWithTime(r.issueDate, r.time)}</span> },
    { key: 'total', header: 'Importe', align: 'right', render: (r) => <span className="font-mono font-medium text-slate-900">{formatCurrency(r.total)}</span> },
    { key: 'status', header: 'Estado', render: (r) => <StatusText label={r.status} tone={getStatusTone(r.status)} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Finanzas y fiscal"
        title="Comprobantes"
        description="Estructura visual de facturas, boletas, notas de crédito y guías de remisión."
      />

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por serie, número o cliente..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          { value: 'Factura', label: 'Facturas' },
          { value: 'Boleta', label: 'Boletas' },
          { value: 'Guía de remisión', label: 'Guías' },
        ]}
        activeTab={docType}
        onTabChange={setDocType}
      />

      <DataTable columns={columns} rows={filtered} footerSummary="Documentos fiscales de muestra sin conexión a ente tributario." />
    </div>
  );
}
