import { useMemo, useState } from 'react';
import type { AuditLogEntry } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText } from '../../components/ui/StatusText';

export interface HistorialViewProps {
  entries: AuditLogEntry[];
}

function getAreaTone(area: AuditLogEntry['area']): 'info' | 'neutral' | 'positive' | 'warning' {
  if (area === 'Ventas') return 'info';
  if (area === 'Clientes') return 'positive';
  if (area === 'Proveedores') return 'warning';
  return 'neutral';
}

export function HistorialView({ entries }: HistorialViewProps) {
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('Todos');

  const salesCount = useMemo(
    () => entries.filter((e) => e.area === 'Ventas').length,
    [entries]
  );
  const inventoryCount = useMemo(
    () => entries.filter((e) => e.area === 'Inventario').length,
    [entries]
  );
  const clientsCount = useMemo(
    () => entries.filter((e) => e.area === 'Clientes').length,
    [entries]
  );
  const suppliersCount = useMemo(
    () => entries.filter((e) => e.area === 'Proveedores').length,
    [entries]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      const matchArea = areaFilter === 'Todos' || e.area === areaFilter;
      const matchQuery =
        !q ||
        e.user.toLowerCase().includes(q) ||
        e.roleLabel.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        e.target.toLowerCase().includes(q) ||
        e.previousValue.toLowerCase().includes(q) ||
        e.newValue.toLowerCase().includes(q) ||
        (e.approvedBy ?? '').toLowerCase().includes(q) ||
        e.date.toLowerCase().includes(q);
      return matchArea && matchQuery;
    });
  }, [entries, search, areaFilter]);

  const columns: ColumnDef<AuditLogEntry>[] = [
    {
      key: 'date',
      header: 'Fecha y hora',
      className: 'whitespace-nowrap',
      render: (r) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">{r.date}</span>
      ),
    },
    {
      key: 'user',
      header: 'Usuario / Rol',
      render: (r) => (
        <div className="min-w-[130px]">
          <div className="text-sm font-medium text-slate-900">{r.user}</div>
          <div className="text-[11px] text-slate-500">{r.roleLabel}</div>
        </div>
      ),
    },
    {
      key: 'area',
      header: 'Módulo',
      render: (r) => <StatusText label={r.area} tone={getAreaTone(r.area)} />,
    },
    {
      key: 'action',
      header: 'Acción',
      render: (r) => (
        <div className="min-w-[150px]">
          <div className="font-semibold text-slate-900">{r.action}</div>
          <div className="truncate text-[11px] text-slate-500">{r.target}</div>
        </div>
      ),
    },
    {
      key: 'previousValue',
      header: 'Valor anterior',
      render: (r) => (
        <div className="max-w-[240px] whitespace-normal text-xs leading-relaxed text-slate-600">
          {r.previousValue}
        </div>
      ),
    },
    {
      key: 'newValue',
      header: 'Valor nuevo',
      render: (r) => (
        <div className="max-w-[240px] whitespace-normal text-xs font-medium leading-relaxed text-slate-900">
          {r.newValue}
        </div>
      ),
    },
    {
      key: 'approvedBy',
      header: 'Aprobado por',
      render: (r) => (
        <div className="min-w-[130px] text-xs text-slate-700">
          {r.approvedBy ? (
            <span className="font-medium text-slate-900">{r.approvedBy}</span>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Auditoría · Solo Administración y Gerencia"
        title="Historial"
        description="Registro cronológico de cambios en ventas, inventario, clientes y proveedores con fecha, hora, usuario o rol, acción, valor anterior, valor nuevo y quién aprobó."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total de cambios"
          value={String(entries.length)}
          context="Registrados en esta sesión"
          onClick={() => setAreaFilter('Todos')}
        />
        <StatCard
          label="Cambios en ventas"
          value={String(salesCount)}
          context="Altas, ediciones y anulaciones"
          onClick={() => setAreaFilter('Ventas')}
        />
        <StatCard
          label="Cambios en inventario"
          value={String(inventoryCount)}
          context="Obras y movimientos de stock"
          onClick={() => setAreaFilter('Inventario')}
        />
        <StatCard
          label="Cambios en clientes"
          value={String(clientsCount)}
          context="Altas, ediciones y eliminaciones"
          onClick={() => setAreaFilter('Clientes')}
        />
        <StatCard
          label="Cambios en proveedores"
          value={String(suppliersCount)}
          context="Altas, ediciones y eliminaciones"
          onClick={() => setAreaFilter('Proveedores')}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por usuario, rol, acción, cliente, proveedor, obra o pedido..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          { value: 'Ventas', label: `Ventas (${salesCount})` },
          { value: 'Inventario', label: `Inventario (${inventoryCount})` },
          { value: 'Clientes', label: `Clientes (${clientsCount})` },
          { value: 'Proveedores', label: `Proveedores (${suppliersCount})` },
        ]}
        activeTab={areaFilter}
        onTabChange={setAreaFilter}
      />

      <DataTable
        columns={columns}
        rows={filtered}
        emptyTitle="Sin cambios registrados aún"
        emptyDescription="Cada vez que se registre, edite, anule, elimine o deshaga un cambio en ventas, inventario, clientes o proveedores, aparecerá aquí con su fecha, hora, valor anterior y nuevo."
        footerSummary={
          filtered.length > 0
            ? `Mostrando ${filtered.length} de ${entries.length} registros de auditoría en esta sesión.`
            : undefined
        }
      />
    </div>
  );
}
