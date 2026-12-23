import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Book, Customer, ModuleId, NotificationItem, UserRole } from '../../types/erp';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { DemoNotice } from '../ui/DemoNotice';
import { OfflineIndicator } from '../ui/OfflineIndicator';

export interface AppShellProps {
  activeModule: ModuleId;
  activeRole: UserRole;
  books: Book[];
  customers: Customer[];
  canGoBack: boolean;
  onGoBack: () => void;
  onChangeRole: (role: UserRole) => void;
  onSelectModule: (id: ModuleId) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onNotificationClick: (item: NotificationItem) => void;
  pendingRequestsCount?: number;
  children: ReactNode;
}

export function AppShell({
  activeModule,
  activeRole,
  books,
  customers,
  canGoBack,
  onGoBack,
  onChangeRole,
  onSelectModule,
  notifications,
  onMarkAllRead,
  onNotificationClick,
  pendingRequestsCount = 0,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <Sidebar
        activeModule={activeModule}
        activeRole={activeRole}
        onSelectModule={onSelectModule}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        pendingRequestsCount={pendingRequestsCount}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeModule={activeModule}
          activeRole={activeRole}
          books={books}
          customers={customers}
          onChangeRole={onChangeRole}
          onSelectModule={onSelectModule}
          onOpenMobileMenu={() => setMobileOpen(true)}
          notifications={notifications}
          onMarkAllRead={onMarkAllRead}
          onNotificationClick={onNotificationClick}
        />

        <DemoNotice />

        {canGoBack && (
          <div className="sticky top-[76px] z-20 pointer-events-none mx-auto w-full max-w-[1400px] px-4 pt-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={onGoBack}
              aria-label="Regresar a la ventana anterior"
              title="Regresar a la ventana anterior"
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-4 py-2 text-xs font-semibold text-slate-800 shadow-lg shadow-slate-900/15 backdrop-blur-sm transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-[#1E40AF]/30 hover:bg-white hover:text-[#1E40AF] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Volver</span>
            </button>
          </div>
        )}

        <main
          className={`mx-auto w-full max-w-[1400px] flex-1 px-4 pb-6 sm:px-6 lg:px-8 lg:pb-8 ${
            canGoBack ? 'pt-3 lg:pt-4' : 'pt-6 lg:pt-8'
          }`}
        >
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1400px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>PercyBooks · Estructura visual del ERP editorial</span>
            <span>Primera etapa · Arquitectura preparada para Supabase y PWA</span>
          </div>
        </footer>
      </div>

      <OfflineIndicator />
    </div>
  );
}
