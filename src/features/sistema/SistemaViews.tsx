import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { DEMO_CATEGORY_MIX } from '../../data/demoData';
import { NAV_ITEMS, ROLE_PERMISSION_MATRIX, ROLES } from '../../config/navigation';
import { SUPABASE_PLANNED_TABLES, isSupabaseConfigured } from '../../lib/supabase/config';
import { formatCurrency } from '../../lib/formatters';
import type { UserRole } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusText } from '../../components/ui/StatusText';
import { PWAInstallButton } from '../../components/ui/PWAInstallButton';

export function ReportesView() {
  const [notice, setNotice] = useState<string | null>(null);

  const reportTemplates = [
    {
      id: 'rep-01',
      title: 'Ventas por categoría editorial',
      description: 'Resumen comparativo de facturación y unidades vendidas por sello y línea.',
      cadence: 'Mensual · PDF / CSV',
    },
    {
      id: 'rep-02',
      title: 'Rotación e inventario valorizado',
      description: 'Valorización de stock por almacén e identificación de títulos de baja rotación.',
      cadence: 'Semanal · XLSX / CSV',
    },
    {
      id: 'rep-03',
      title: 'Antigüedad de cuentas por cobrar',
      description: 'Tramos de vencimiento a 30, 60 y más de 90 días por cliente.',
      cadence: 'Diario · PDF / XLSX',
    },
  ];

  const handlePreviewExport = (title: string) => {
    setNotice(`Exportación preparada para "${title}" — disponible cuando se conecten datos reales.`);
    window.setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Análisis y sistema"
        title="Reportes"
        description="Plantillas de informes comerciales, financieros y de inventario para gerencia."
      />

      {notice && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-medium text-[#1E40AF]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Categoría líder (demo)" value="Literatura" context="32% de participación en ventas" />
        <StatCard label="Margen bruto ref." value="45.8%" context="Promedio referencial demo" />
        <StatCard label="Reportes configurados" value="3" context="Plantillas estructurales listas" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Participación por categoría (demo)</h2>
        <p className="mt-0.5 text-xs text-slate-500">Distribución estimada de ventas del mes en soles (PEN)</p>
        <div className="mt-4 h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={DEMO_CATEGORY_MIX} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis dataKey="category" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `S/${Math.round(v / 1000)}k`} />
              <Tooltip
                formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Ventas (demo)']}
                contentStyle={{ borderRadius: '10px', border: '1px solid #E5E7EB', fontSize: '12px' }}
              />
              <Bar dataKey="value" fill="#0F172A" radius={[4, 4, 0, 0]} barSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {reportTemplates.map((rep) => (
          <div key={rep.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">{rep.cadence}</p>
            <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{rep.title}</h3>
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">{rep.description}</p>
            <button
              type="button"
              onClick={() => handlePreviewExport(rep.title)}
              className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exportar (vista previa)</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface ConfiguracionViewProps {
  activeRole: UserRole;
  onChangeRole: (role: UserRole) => void;
}

export function ConfiguracionView({ activeRole, onChangeRole }: ConfiguracionViewProps) {
  const [tab, setTab] = useState<'roles' | 'supabase' | 'empresa' | 'pwa'>('roles');
  const [savedMsg, setSavedMsg] = useState(false);
  const supabaseReady = isSupabaseConfigured();

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Análisis y sistema"
        title="Configuración"
        description="Gestión de permisos por rol, perfil de empresa, instalación PWA y preparación para Supabase."
      />

      {/* Section tabs */}
      <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
        {[
          { id: 'roles', label: 'Roles y permisos' },
          { id: 'supabase', label: 'Arquitectura Supabase' },
          { id: 'empresa', label: 'Datos de empresa' },
          { id: 'pwa', label: 'Aplicación PWA' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'roles' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(Object.keys(ROLES) as UserRole[]).map((roleKey) => {
              const role = ROLES[roleKey];
              const isCurrent = roleKey === activeRole;
              return (
                <div
                  key={roleKey}
                  className={`rounded-xl border p-5 transition-colors ${
                    isCurrent ? 'border-[#1E40AF] bg-white' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{role.label}</h3>
                    {isCurrent && <StatusText label="Vista activa" tone="info" />}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{role.description}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    {role.allowedModules.length} de {NAV_ITEMS.length} módulos habilitados
                  </p>
                  <button
                    type="button"
                    onClick={() => onChangeRole(roleKey)}
                    className={`mt-4 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isCurrent
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isCurrent ? 'Rol seleccionado' : `Simular vista ${role.label}`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">Matriz referencial de permisos</h3>
            </div>
            <div className="erp-scroll overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75">
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Módulo</th>
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Administración</th>
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Gerencia</th>
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Ventas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ROLE_PERMISSION_MATRIX.map((row) => (
                    <tr key={row.moduleId} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2.5 text-[13px] font-medium text-slate-800">{row.module}</td>
                      <td className="px-5 py-2.5"><StatusText label={row.admin} tone="positive" /></td>
                      <td className="px-5 py-2.5">
                        <StatusText
                          label={row.gerencia}
                          tone={row.gerencia === 'Total' ? 'positive' : row.gerencia === 'Lectura' ? 'info' : 'neutral'}
                        />
                      </td>
                      <td className="px-5 py-2.5">
                        <StatusText
                          label={row.ventas}
                          tone={row.ventas === 'Total' ? 'positive' : row.ventas === 'Lectura' ? 'info' : 'neutral'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'supabase' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Estado de integración Supabase</h3>
                <p className="mt-1 text-xs text-slate-600">
                  No se almacenan credenciales ni se realizan llamadas a bases de datos en esta primera etapa.
                </p>
              </div>
              <StatusText
                label={supabaseReady ? 'Variables detectadas' : 'Sin conectar (etapa visual)'}
                tone={supabaseReady ? 'positive' : 'warning'}
              />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3.5">
                <p className="font-mono text-xs font-medium text-slate-800">VITE_SUPABASE_URL</p>
                <p className="mt-1 text-xs text-slate-500">Definida en .env.example (sin configurar)</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3.5">
                <p className="font-mono text-xs font-medium text-slate-800">VITE_SUPABASE_ANON_KEY</p>
                <p className="mt-1 text-xs text-slate-500">Solo llave pública con políticas RLS estrictas</p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">Esquema de tablas planificado</h3>
            </div>
            <div className="erp-scroll overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75">
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Tabla</th>
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Módulo</th>
                    <th className="px-5 py-2.5 text-xs font-semibold text-slate-600">Política RLS sugerida</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SUPABASE_PLANNED_TABLES.map((t) => (
                    <tr key={t.name}>
                      <td className="px-5 py-2.5 font-mono text-xs font-medium text-slate-900">public.{t.name}</td>
                      <td className="px-5 py-2.5 text-[13px] text-slate-700">{t.module}</td>
                      <td className="px-5 py-2.5 text-xs text-slate-500">{t.rls}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'empresa' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Perfil de la organización</h3>
          <p className="mt-1 text-xs text-slate-500">Formulario estructural de demostración.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSavedMsg(true);
              window.setTimeout(() => setSavedMsg(false), 3000);
            }}
            className="mt-5 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nombre comercial</label>
                <input type="text" defaultValue="PercyBooks" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Moneda base</label>
                <select defaultValue="PEN" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm">
                  <option value="PEN">Sol peruano (PEN)</option>
                  <option value="USD">Dólar estadounidense (USD)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Razón social</label>
              <input type="text" placeholder="Por definir en configuración real" className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            </div>
            {savedMsg && (
              <p className="text-xs font-medium text-[#1E40AF]">
                Vista previa validada. No se persistieron cambios en servidor.
              </p>
            )}
            <div className="pt-2">
              <button type="submit" className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]">
                Guardar borrador local
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'pwa' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900">Aplicación web progresiva (PWA)</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            PercyBooks incluye manifiesto web, service worker y soporte de caché para recursos estáticos, permitiendo instalarlo como aplicación independiente en escritorio, tablet o celular.
          </p>
          <div className="mt-5">
            <PWAInstallButton variant="panel" />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-slate-800">Nombre corto</p>
              <p className="mt-0.5 text-xs text-slate-500">PercyBooks (10 caracteres)</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800">Modo de pantalla</p>
              <p className="mt-0.5 text-xs text-slate-500">Standalone (ventana independiente)</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800">Iconos incluidos</p>
              <p className="mt-0.5 text-xs text-slate-500">192×192, 512×512, maskable y Apple 180×180</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-800">Indicador sin conexión</p>
              <p className="mt-0.5 text-xs text-slate-500">Aviso automático ante pérdida de red</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
