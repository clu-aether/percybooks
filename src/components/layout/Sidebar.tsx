import {
  Home,
  LayoutDashboard,
  BookOpen,
  ShoppingBag,
  Receipt,
  ClipboardCheck,
  Users,
  Building2,
  Landmark,
  Wallet,
  FileCheck2,
  Truck,
  MessageSquare,
  Sparkles,
  BarChart3,
  History,
  Settings,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { NAV_ITEMS } from '../../config/navigation';
import type { ModuleId, UserRole } from '../../types/erp';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { PercyBooksLogo } from '../ui/PercyBooksLogo';

const MODULE_ICONS: Record<ModuleId, ComponentType<{ className?: string }>> = {
  inicio: Home,
  dashboard: LayoutDashboard,
  catalogo: BookOpen,
  compras: ShoppingBag,
  ventas: Receipt,
  solicitudes: ClipboardCheck,
  clientes: Users,
  proveedores: Building2,
  finanzas: Landmark,
  'cuentas-por-cobrar': Wallet,
  comprobantes: FileCheck2,
  logistica: Truck,
  whatsapp: MessageSquare,
  ia: Sparkles,
  reportes: BarChart3,
  historial: History,
  configuracion: Settings,
};

export interface SidebarProps {
  activeModule: ModuleId;
  activeRole: UserRole;
  onSelectModule: (id: ModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  pendingRequestsCount?: number;
}

export function Sidebar({
  activeModule,
  activeRole,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
  pendingRequestsCount = 0,
}: SidebarProps) {
  const renderNavContent = (isMobileDrawer: boolean) => {
    const showLabels = isMobileDrawer || !collapsed;

    return (
      <div className="flex h-full flex-col bg-[#0F172A] text-slate-300">
        {/* Brand logo */}
        <div
          className={`flex shrink-0 border-b border-slate-800/90 ${
            showLabels
              ? 'h-20 items-center justify-between gap-2 px-4'
              : 'flex-col items-center gap-2.5 px-2 py-3'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectModule('inicio');
              onCloseMobile();
            }}
            aria-label="Ir a Inicio de PercyBooks"
            className="flex min-w-0 items-center rounded-lg transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#89A2DF]"
          >
            <PercyBooksLogo
              className={`shrink-0 rounded-lg border border-white/10 ${
                showLabels ? 'h-[52px] w-auto' : 'h-8 w-auto'
              }`}
            />
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú de navegación"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
              title={collapsed ? 'Expandir menú' : 'Contraer menú'}
              className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Single-column navigation list with "generar" hover animation */}
        <nav
          aria-label="Menú principal del ERP"
          className="erp-scroll flex-1 overflow-y-auto px-3 py-4"
        >
          <ul className="space-y-1">
            {NAV_ITEMS.filter((item) => item.allowedRoles.includes(activeRole)).map((item) => {
              const Icon = MODULE_ICONS[item.id];
              const isActive = activeModule === item.id;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectModule(item.id);
                      onCloseMobile();
                    }}
                    title={!showLabels ? item.label : undefined}
                    className={`nav-generate-btn group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#89A2DF] ${
                      isActive
                        ? 'border-[#89A2DF]/30 bg-[#1E40AF]/30 text-white'
                        : 'text-slate-300 hover:text-white'
                    } ${!showLabels ? 'justify-center px-0' : ''}`}
                  >
                    <Icon
                      className={`nav-generate-icon h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#93B4F5]' : 'text-slate-400'
                      }`}
                    />
                    {showLabels && (
                      <>
                        <span className="nav-generate-label min-w-0 flex-1 truncate text-left">
                          {item.label}
                        </span>
                        {item.id === 'solicitudes' && pendingRequestsCount > 0 && (
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                            {pendingRequestsCount}
                          </span>
                        )}
                        {item.futureIntegration && (
                          <span className="shrink-0 text-[10px] font-normal text-slate-400">
                            Próx.
                          </span>
                        )}
                      </>
                    )}
                    <span aria-hidden="true" className="nav-generate-bar" />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom PWA install slot */}
        {showLabels && (
          <div className="shrink-0 border-t border-slate-800/90 p-3">
            <PWAInstallButton variant="sidebar" />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-800 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:block ${
          collapsed ? 'w-[68px]' : 'w-[256px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile / tablet drawer with smooth slide animation */}
      <div
        className={`fixed inset-0 z-50 flex lg:hidden ${
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className={`fixed inset-0 bg-slate-900/50 backdrop-blur-[1px] transition-opacity duration-300 ease-out ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <aside
          className={`relative z-10 h-full w-[272px] max-w-[85vw] shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderNavContent(true)}
        </aside>
      </div>
    </>
  );
}
