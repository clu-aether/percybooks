import { useState } from 'react';
import { AppShell } from './components/layout/AppShell';
import { NAV_ITEMS, ROLES } from './config/navigation';
import {
  DEMO_BOOKS,
  DEMO_CUSTOMERS,
  DEMO_NOTIFICATIONS,
  DEMO_PURCHASES,
  DEMO_SALES_ORDERS,
} from './data/demoData';
import type {
  Book,
  Customer,
  ModuleId,
  NotificationItem,
  PurchaseOrder,
  SalesOrder,
  UserRole,
} from './types/erp';
import { InicioView } from './features/inicio/InicioView';
import { DashboardView } from './features/dashboard/DashboardView';
import { CatalogoView } from './features/catalogo/CatalogoView';
import {
  ClientesView,
  ComprasView,
  VentasView,
} from './features/comercial/ComercialViews';
import {
  ComprobantesView,
  CuentasPorCobrarView,
  FinanzasView,
} from './features/finanzas/FinanzasViews';
import {
  InteligenciaIAView,
  LogisticaView,
  WhatsAppView,
} from './features/canales/CanalesViews';
import { ConfiguracionView, ReportesView } from './features/sistema/SistemaViews';

function computeBookStatus(stock: number, minStock: number): Book['status'] {
  if (stock <= 0) return 'Agotado';
  if (stock <= minStock) return 'Stock bajo';
  return 'Disponible';
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('inicio');
  const [navHistory, setNavHistory] = useState<ModuleId[]>([]);
  const [inventoryFilterPreset, setInventoryFilterPreset] = useState<{
    tab: string;
    token: number;
  } | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('admin');
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [books, setBooks] = useState<Book[]>(DEMO_BOOKS);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>(DEMO_SALES_ORDERS);
  const [customers, setCustomers] = useState<Customer[]>(DEMO_CUSTOMERS);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>(DEMO_PURCHASES);

  const navigateTo = (nextModule: ModuleId) => {
    if (nextModule === activeModule) return;
    setNavHistory((prev) => [...prev, activeModule]);
    setActiveModule(nextModule);
  };

  const handleGoBack = () => {
    setNavHistory((prev) => {
      const next = [...prev];
      while (next.length > 0) {
        const candidate = next.pop()!;
        const navItem = NAV_ITEMS.find((item) => item.id === candidate);
        if (navItem && navItem.allowedRoles.includes(activeRole)) {
          setActiveModule(candidate);
          return next;
        }
      }
      return [];
    });
  };

  const handleOpenInventoryFilter = (tab: string) => {
    setInventoryFilterPreset({ tab, token: Date.now() });
    navigateTo('catalogo');
  };

  const handleRoleChange = (nextRole: UserRole) => {
    setActiveRole(nextRole);
    setNavHistory((prev) =>
      prev.filter((mod) => {
        const navItem = NAV_ITEMS.find((item) => item.id === mod);
        return Boolean(navItem && navItem.allowedRoles.includes(nextRole));
      })
    );
    const currentNav = NAV_ITEMS.find((item) => item.id === activeModule);
    if (currentNav && !currentNav.allowedRoles.includes(nextRole)) {
      setActiveModule('inicio');
    }
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleNotificationClick = (item: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n))
    );
    const navItem = NAV_ITEMS.find((n) => n.id === item.module);
    if (navItem && navItem.allowedRoles.includes(activeRole)) {
      if (item.module === 'catalogo') {
        handleOpenInventoryFilter('Stock crítico');
      } else {
        navigateTo(item.module);
      }
    }
  };

  const handleAddBook = (newBook: Book) => {
    if (activeRole === 'ventas') return;
    setBooks((prev) => [newBook, ...prev]);
  };

  const handleBooksChange: React.Dispatch<React.SetStateAction<Book[]>> = (updater) => {
    if (activeRole === 'ventas') return;
    setBooks(updater);
  };

  const handleRegisterSale = ({
    bookId,
    quantity,
    customer,
    dni,
    channel,
    paymentMethod,
    status = 'Entregado',
    notes,
  }: {
    bookId: string;
    quantity: number;
    customer: string;
    dni?: string;
    channel: SalesOrder['channel'];
    paymentMethod?: string;
    status?: SalesOrder['status'];
    notes?: string;
  }): { ok: boolean; error?: string; orderCode?: string; remainingStock?: number } => {
    const target = books.find((b) => b.id === bookId);
    if (!target) {
      return { ok: false, error: 'El libro seleccionado ya no existe en el inventario.' };
    }
    if (quantity > target.stock) {
      return {
        ok: false,
        error: `No se puede registrar la venta porque el stock no coincide con la cantidad vendida (stock disponible: ${target.stock} u., cantidad ingresada: ${quantity} u.).`,
      };
    }

    const remainingStock = target.stock - quantity;
    setBooks((prev) =>
      prev.map((b) =>
        b.id === bookId
          ? {
              ...b,
              stock: remainingStock,
              soldThisMonth: b.soldThisMonth + quantity,
              status: computeBookStatus(remainingStock, b.minStock),
            }
          : b
      )
    );

    const nextSeq = 416 + salesOrders.length;
    const orderCode = `PED-2026-0${nextSeq}`;
    const now = new Date();
    const today = new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(now);
    const saleDateIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const newOrder: SalesOrder = {
      id: `so-local-${Date.now()}`,
      code: orderCode,
      customer,
      dni,
      channel,
      paymentMethod: paymentMethod ?? 'Efectivo',
      bookId,
      bookTitle: target.title,
      unitPrice: target.price,
      date: today,
      saleDateIso,
      seller: ROLES[activeRole].userName,
      itemsCount: quantity,
      total: Number((quantity * target.price).toFixed(2)),
      status: status === 'Anulada' ? 'Entregado' : status,
      notes,
    };

    setSalesOrders((prev) => [newOrder, ...prev]);
    return { ok: true, orderCode, remainingStock };
  };

  const handleAddManualSale = (order: SalesOrder) => {
    setSalesOrders((prev) => [order, ...prev]);
  };

  const handleUpdateSale = (updated: SalesOrder): { ok: boolean; error?: string } => {
    const existing = salesOrders.find((o) => o.id === updated.id);
    if (!existing) {
      return { ok: false, error: 'La venta ya no existe.' };
    }
    if (existing.status === 'Anulada') {
      return { ok: false, error: 'No se puede editar una venta que ya fue anulada.' };
    }
    if (updated.status === 'Anulada') {
      return { ok: false, error: 'Para anular una venta usa la opción "Anular venta".' };
    }

    const oldBookId = existing.bookId;
    const newBookId = updated.bookId;
    let normalizedOrder: SalesOrder = { ...updated };

    if (newBookId && oldBookId === newBookId) {
      const target = books.find((b) => b.id === newBookId);
      if (target) {
        const delta = updated.itemsCount - existing.itemsCount;
        if (delta > target.stock) {
          return {
            ok: false,
            error: `No hay suficiente stock para aumentar la cantidad (disponible adicional: ${target.stock} u.).`,
          };
        }
        if (delta !== 0) {
          const nextStock = target.stock - delta;
          setBooks((prev) =>
            prev.map((b) =>
              b.id === newBookId
                ? {
                    ...b,
                    stock: nextStock,
                    soldThisMonth: Math.max(0, b.soldThisMonth + delta),
                    status: computeBookStatus(nextStock, b.minStock),
                  }
                : b
            )
          );
        }
        normalizedOrder = {
          ...updated,
          bookTitle: target.title,
          unitPrice: target.price,
          total: Number((updated.itemsCount * target.price).toFixed(2)),
        };
      }
    } else if (oldBookId !== newBookId) {
      const newTarget = newBookId ? books.find((b) => b.id === newBookId) : undefined;
      if (newBookId && !newTarget) {
        return { ok: false, error: 'La obra seleccionada ya no existe en el inventario.' };
      }
      if (newTarget && updated.itemsCount > newTarget.stock) {
        return {
          ok: false,
          error: `Stock insuficiente en "${newTarget.title}" (disponible: ${newTarget.stock} u., solicitado: ${updated.itemsCount} u.).`,
        };
      }
      setBooks((prev) =>
        prev.map((b) => {
          if (oldBookId && b.id === oldBookId) {
            const restored = b.stock + existing.itemsCount;
            return {
              ...b,
              stock: restored,
              soldThisMonth: Math.max(0, b.soldThisMonth - existing.itemsCount),
              status: computeBookStatus(restored, b.minStock),
            };
          }
          if (newTarget && b.id === newTarget.id) {
            const deducted = b.stock - updated.itemsCount;
            return {
              ...b,
              stock: deducted,
              soldThisMonth: b.soldThisMonth + updated.itemsCount,
              status: computeBookStatus(deducted, b.minStock),
            };
          }
          return b;
        })
      );
      if (newTarget) {
        normalizedOrder = {
          ...updated,
          bookTitle: newTarget.title,
          unitPrice: newTarget.price,
          total: Number((updated.itemsCount * newTarget.price).toFixed(2)),
        };
      }
    }

    setSalesOrders((prev) => prev.map((o) => (o.id === normalizedOrder.id ? normalizedOrder : o)));
    return { ok: true };
  };

  const handleCancelSale = (
    id: string,
    reason: string
  ): { ok: boolean; error?: string; restoredUnits?: number; bookTitle?: string } => {
    if (activeRole === 'ventas') {
      return { ok: false, error: 'El rol Ventas no tiene permiso para anular ventas.' };
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      return { ok: false, error: 'Debes indicar el motivo de la anulación.' };
    }
    const existing = salesOrders.find((o) => o.id === id);
    if (!existing) {
      return { ok: false, error: 'La venta seleccionada no existe.' };
    }
    if (existing.status === 'Anulada') {
      return { ok: false, error: 'Esta venta ya fue anulada previamente.' };
    }

    let restoredUnits: number | undefined;
    let bookTitle: string | undefined;

    if (existing.bookId) {
      const target = books.find((b) => b.id === existing.bookId);
      if (target) {
        const nextStock = target.stock + existing.itemsCount;
        restoredUnits = existing.itemsCount;
        bookTitle = target.title;
        setBooks((prev) =>
          prev.map((b) =>
            b.id === existing.bookId
              ? {
                  ...b,
                  stock: nextStock,
                  soldThisMonth: Math.max(0, b.soldThisMonth - existing.itemsCount),
                  status: computeBookStatus(nextStock, b.minStock),
                }
              : b
          )
        );
      }
    }

    const cancelledAt = new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    setSalesOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'Anulada',
              cancellationReason: trimmedReason,
              cancelledAt,
            }
          : o
      )
    );
    return { ok: true, restoredUnits, bookTitle };
  };

  const handleAddCustomer = (customer: Customer) => {
    setCustomers((prev) => [customer, ...prev]);
  };

  const handleUpdateCustomer = (updated: Customer) => {
    setCustomers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleDeleteCustomer = (id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddPurchase = (order: PurchaseOrder) => {
    setPurchases((prev) => [order, ...prev]);
  };

  const handleUpdatePurchase = (updated: PurchaseOrder) => {
    setPurchases((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeletePurchase = (id: string) => {
    setPurchases((prev) => prev.filter((p) => p.id !== id));
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'inicio':
        return (
          <InicioView
            activeRole={activeRole}
            books={books}
            salesOrders={salesOrders}
            onNavigate={navigateTo}
            onOpenInventoryFilter={handleOpenInventoryFilter}
            onAddBook={handleAddBook}
            onRegisterSale={handleRegisterSale}
          />
        );
      case 'dashboard':
        return (
          <DashboardView
            books={books}
            salesOrders={salesOrders}
            onNavigate={navigateTo}
            onOpenInventoryFilter={handleOpenInventoryFilter}
          />
        );
      case 'catalogo':
        return (
          <CatalogoView
            activeRole={activeRole}
            books={books}
            onBooksChange={handleBooksChange}
            filterPreset={inventoryFilterPreset}
          />
        );
      case 'compras':
        return (
          <ComprasView
            books={books}
            purchases={purchases}
            onAddPurchase={handleAddPurchase}
            onUpdatePurchase={handleUpdatePurchase}
            onDeletePurchase={handleDeletePurchase}
          />
        );
      case 'ventas':
        return (
          <VentasView
            activeRole={activeRole}
            books={books}
            salesOrders={salesOrders}
            onRegisterSale={handleRegisterSale}
            onAddManualSale={handleAddManualSale}
            onUpdateSale={handleUpdateSale}
            onCancelSale={handleCancelSale}
          />
        );
      case 'clientes':
        return (
          <ClientesView
            customers={customers}
            onAddCustomer={handleAddCustomer}
            onUpdateCustomer={handleUpdateCustomer}
            onDeleteCustomer={handleDeleteCustomer}
          />
        );
      case 'finanzas':
        return <FinanzasView />;
      case 'cuentas-por-cobrar':
        return <CuentasPorCobrarView />;
      case 'comprobantes':
        return <ComprobantesView />;
      case 'logistica':
        return <LogisticaView />;
      case 'whatsapp':
        return <WhatsAppView />;
      case 'ia':
        return <InteligenciaIAView />;
      case 'reportes':
        return <ReportesView />;
      case 'configuracion':
        return <ConfiguracionView activeRole={activeRole} onChangeRole={handleRoleChange} />;
      default:
        return (
          <InicioView
            activeRole={activeRole}
            books={books}
            salesOrders={salesOrders}
            onNavigate={navigateTo}
            onOpenInventoryFilter={handleOpenInventoryFilter}
            onAddBook={handleAddBook}
            onRegisterSale={handleRegisterSale}
          />
        );
    }
  };

  return (
    <AppShell
      activeModule={activeModule}
      activeRole={activeRole}
      books={books}
      customers={customers}
      canGoBack={navHistory.length > 0}
      onGoBack={handleGoBack}
      onChangeRole={handleRoleChange}
      onSelectModule={navigateTo}
      notifications={notifications}
      onMarkAllRead={handleMarkAllRead}
      onNotificationClick={handleNotificationClick}
    >
      {renderModule()}
    </AppShell>
  );
}
