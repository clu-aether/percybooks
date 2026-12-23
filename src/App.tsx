import { useEffect, useState, type CSSProperties } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { NAV_ITEMS, ROLES } from './config/navigation';
import {
  DEMO_BOOKS,
  DEMO_CUSTOMERS,
  DEMO_NOTIFICATIONS,
  DEMO_PURCHASES,
  DEMO_SALES_ORDERS,
  DEMO_SUPPLIERS,
} from './data/demoData';
import type {
  AuditLogEntry,
  Book,
  Customer,
  ModuleId,
  NotificationItem,
  PurchaseOrder,
  SaleChangeRequest,
  SalesOrder,
  Supplier,
  UserRole,
} from './types/erp';
import { formatCurrency, formatDateLabel, formatTimeLabel } from './lib/formatters';
import {
  EDIT_WINDOW_EXPIRED_MESSAGE,
  canModifyRecord,
  getRemainingEditMinutes,
} from './lib/editWindow';
import { InicioView } from './features/inicio/InicioView';
import { DashboardView } from './features/dashboard/DashboardView';
import { CatalogoView } from './features/catalogo/CatalogoView';
import {
  ClientesView,
  ComprasView,
  VentasView,
} from './features/comercial/ComercialViews';
import { ProveedoresView } from './features/comercial/ProveedoresView';
import { SolicitudesView } from './features/comercial/SolicitudesView';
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
import { HistorialView } from './features/sistema/HistorialView';

function computeBookStatus(stock: number, minStock: number): Book['status'] {
  if (stock <= 0) return 'Agotado';
  if (stock <= minStock) return 'Stock bajo';
  return 'Disponible';
}

function formatAuditTimestamp(): string {
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function buildSaleDiff(prev: SalesOrder, next: SalesOrder): { previousValue: string; newValue: string } | null {
  const prevParts: string[] = [];
  const nextParts: string[] = [];
  const compare = (label: string, a: string, b: string) => {
    if (a !== b) {
      prevParts.push(`${label}: ${a}`);
      nextParts.push(`${label}: ${b}`);
    }
  };

  compare('Obra', prev.bookTitle ?? '—', next.bookTitle ?? '—');
  compare('Cliente', prev.customer, next.customer);
  compare('DNI', prev.dni ?? '—', next.dni ?? '—');
  compare('Canal', prev.channel, next.channel);
  compare('Pago', prev.paymentMethod ?? 'Efectivo', next.paymentMethod ?? 'Efectivo');
  compare('Fecha', prev.date, next.date);
  compare('Hora', prev.time ?? '—', next.time ?? '—');
  compare('Cantidad', `${prev.itemsCount} u.`, `${next.itemsCount} u.`);
  compare(
    'P. unitario',
    prev.unitPrice !== undefined ? formatCurrency(prev.unitPrice) : '—',
    next.unitPrice !== undefined ? formatCurrency(next.unitPrice) : '—'
  );
  compare('Total', formatCurrency(prev.total), formatCurrency(next.total));
  compare('Estado', prev.status, next.status);
  compare('Notas', prev.notes ?? '—', next.notes ?? '—');

  if (prevParts.length === 0) return null;
  return {
    previousValue: prevParts.join(' · '),
    newValue: nextParts.join(' · '),
  };
}

function buildCustomerDiff(
  prev: Customer,
  next: Customer
): { previousValue: string; newValue: string } | null {
  const prevParts: string[] = [];
  const nextParts: string[] = [];
  const compare = (label: string, a: string, b: string) => {
    if (a !== b) {
      prevParts.push(`${label}: ${a}`);
      nextParts.push(`${label}: ${b}`);
    }
  };

  compare('Nombre', prev.name, next.name);
  compare('DNI', prev.taxId, next.taxId);
  compare('Teléfono', prev.phone, next.phone);
  compare('Correo', prev.email, next.email);
  compare('Dirección', prev.address, next.address);
  compare('Ciudad', prev.city, next.city);
  compare('Tipo', prev.segment, next.segment);
  compare('Estado', prev.status, next.status);
  compare('Crédito', formatCurrency(prev.creditLimit), formatCurrency(next.creditLimit));
  compare('Saldo', formatCurrency(prev.balanceDue), formatCurrency(next.balanceDue));

  if (prevParts.length === 0) return null;
  return {
    previousValue: prevParts.join(' · '),
    newValue: nextParts.join(' · '),
  };
}

function buildSupplierDiff(
  prev: Supplier,
  next: Supplier
): { previousValue: string; newValue: string } | null {
  const prevParts: string[] = [];
  const nextParts: string[] = [];
  const compare = (label: string, a: string, b: string) => {
    if (a !== b) {
      prevParts.push(`${label}: ${a}`);
      nextParts.push(`${label}: ${b}`);
    }
  };

  compare('Tipo', prev.personType, next.personType);
  compare('Nombre / Razón social', prev.name, next.name);
  compare(prev.documentType, prev.taxId, next.taxId);
  compare('Categoría', prev.category, next.category);
  compare('Contacto', prev.contact, next.contact);
  compare('Teléfono', prev.phone, next.phone);
  compare('Correo', prev.email, next.email);
  compare('Dirección', prev.address, next.address);
  compare('Ciudad', prev.city, next.city);
  compare('Pago', prev.paymentTerms, next.paymentTerms);
  compare('Entrega', `${prev.leadTimeDays} días`, `${next.leadTimeDays} días`);
  compare('Estado', prev.status, next.status);
  compare('Notas', prev.notes ?? '—', next.notes ?? '—');

  if (prevParts.length === 0) return null;
  return {
    previousValue: prevParts.join(' · '),
    newValue: nextParts.join(' · '),
  };
}

interface UndoEntry {
  id: string;
  label: string;
  area: 'Ventas' | 'Inventario' | 'Clientes' | 'Proveedores' | 'Compras';
  createdAt: number;
  snapshot: {
    books: Book[];
    salesOrders: SalesOrder[];
    customers: Customer[];
    suppliers: Supplier[];
    purchases: PurchaseOrder[];
  };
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
  const [suppliers, setSuppliers] = useState<Supplier[]>(DEMO_SUPPLIERS);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>(DEMO_PURCHASES);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [saleRequests, setSaleRequests] = useState<SaleChangeRequest[]>([]);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [undoBannerDismissed, setUndoBannerDismissed] = useState(false);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [salePulse, setSalePulse] = useState<{
    id: number;
    code: string;
    total: number;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!salePulse) return;
    const timeout = window.setTimeout(() => setSalePulse(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [salePulse]);

  const latestUndoId = undoStack[0]?.id ?? null;

  useEffect(() => {
    if (!latestUndoId || undoBannerDismissed) return;
    const timeout = window.setTimeout(() => {
      setUndoBannerDismissed(true);
      setUndoError(null);
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [latestUndoId, undoBannerDismissed]);

  const triggerSalePulse = (code: string, total: number) => {
    setSalePulse({ id: Date.now() + Math.random(), code, total });
  };

  const pushUndoSnapshot = (
    label: string,
    area: UndoEntry['area']
  ) => {
    const now = Date.now();
    setNowMs(now);
    setUndoBannerDismissed(false);
    setUndoError(null);
    setUndoStack((prev) => [
      {
        id: `undo-${now}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        area,
        createdAt: now,
        snapshot: { books, salesOrders, customers, suppliers, purchases },
      },
      ...prev.slice(0, 19),
    ]);
  };

  const handleUndo = () => {
    if (activeRole === 'ventas') {
      setUndoError('El botón Deshacer está disponible solo para Administración y Gerencia.');
      return;
    }
    const latest = undoStack[0];
    if (!latest) return;
    if (!canModifyRecord(activeRole, latest.createdAt, Date.now())) {
      setUndoError('Pasaron los 10 minutos permitidos para deshacer este cambio. Solo Administración o Gerencia pueden deshacerlo.');
      return;
    }

    setBooks(latest.snapshot.books);
    setSalesOrders(latest.snapshot.salesOrders);
    setCustomers(latest.snapshot.customers);
    setSuppliers(latest.snapshot.suppliers);
    setPurchases(latest.snapshot.purchases);
    setUndoStack((prev) => prev.slice(1));
    setUndoError(null);

    if (latest.area !== 'Compras') {
      appendAuditLogs([
        {
          area: latest.area,
          action: 'Cambio deshecho',
          target: latest.label,
          previousValue: latest.label,
          newValue: 'Se restauró el estado anterior',
        },
      ]);
    }
  };

  const appendAuditLogs = (
    entries: Array<Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>>
  ) => {
    if (entries.length === 0) return;
    const timestamp = formatAuditTimestamp();
    const roleDef = ROLES[activeRole];
    const baseId = Date.now();
    const created: AuditLogEntry[] = entries.map((entry, idx) => ({
      ...entry,
      id: `audit-${baseId}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      date: timestamp,
      user: roleDef.userName,
      roleLabel: roleDef.label,
    }));
    setAuditLogs((prev) => [...created, ...prev]);
  };

  const handleLogInventoryAudit = (
    entry: Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>
  ) => {
    if (activeRole === 'ventas') return;
    pushUndoSnapshot(`${entry.action}: ${entry.target}`, 'Inventario');
    appendAuditLogs([entry]);
  };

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
    const stampedBook: Book = { ...newBook, createdAt: newBook.createdAt ?? Date.now() };
    pushUndoSnapshot(`Obra registrada: ${stampedBook.title}`, 'Inventario');
    setBooks((prev) => [stampedBook, ...prev]);
    appendAuditLogs([
      {
        area: 'Inventario',
        action: 'Obra registrada',
        target: stampedBook.title,
        previousValue: '—',
        newValue: `Stock: ${stampedBook.stock} u. · Compra: ${formatCurrency(stampedBook.cost)} · Venta: ${formatCurrency(stampedBook.price)}`,
      },
    ]);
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
    date,
    time,
  }: {
    bookId: string;
    quantity: number;
    customer: string;
    dni?: string;
    channel: SalesOrder['channel'];
    paymentMethod?: string;
    status?: SalesOrder['status'];
    notes?: string;
    date?: string;
    time?: string;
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
    const today = date?.trim() || formatDateLabel(now);
    const saleTime = time?.trim() || formatTimeLabel(now);
    const saleDateIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const createdAt = Date.now();
    const newOrder: SalesOrder = {
      id: `so-local-${createdAt}`,
      code: orderCode,
      customer,
      dni,
      channel,
      paymentMethod: paymentMethod ?? 'Efectivo',
      bookId,
      bookTitle: target.title,
      unitPrice: target.price,
      date: today,
      time: saleTime,
      saleDateIso,
      seller: ROLES[activeRole].userName,
      itemsCount: quantity,
      total: Number((quantity * target.price).toFixed(2)),
      status: status === 'Anulada' ? 'Entregado' : status,
      notes,
      createdAt,
    };

    pushUndoSnapshot(`Venta registrada: ${orderCode}`, 'Ventas');
    setSalesOrders((prev) => [newOrder, ...prev]);
    appendAuditLogs([
      {
        area: 'Ventas',
        action: 'Venta registrada',
        target: orderCode,
        previousValue: '—',
        newValue: `${target.title} (${quantity} u.) · ${formatCurrency(newOrder.total)} · ${customer} · ${newOrder.status}`,
      },
      {
        area: 'Inventario',
        action: 'Stock descontado por venta',
        target: target.title,
        previousValue: `Stock: ${target.stock} u.`,
        newValue: `Stock: ${remainingStock} u. (${orderCode})`,
      },
    ]);
    triggerSalePulse(orderCode, newOrder.total);
    return { ok: true, orderCode, remainingStock };
  };

  const handleAddManualSale = (order: SalesOrder) => {
    const stampedOrder: SalesOrder = { ...order, createdAt: order.createdAt ?? Date.now() };
    pushUndoSnapshot(`Venta registrada: ${stampedOrder.code}`, 'Ventas');
    setSalesOrders((prev) => [stampedOrder, ...prev]);
    appendAuditLogs([
      {
        area: 'Ventas',
        action: 'Venta registrada',
        target: stampedOrder.code,
        previousValue: '—',
        newValue: `${stampedOrder.bookTitle ?? 'Sin obra'} (${stampedOrder.itemsCount} u.) · ${formatCurrency(stampedOrder.total)} · ${stampedOrder.customer}`,
      },
    ]);
    triggerSalePulse(stampedOrder.code, stampedOrder.total);
  };

  const handleUpdateSale = (
    updated: SalesOrder,
    reason?: string
  ): { ok: boolean; error?: string } => {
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

    const trimmedReason = (reason ?? '').trim();

    if (activeRole === 'ventas') {
      const currentUser = ROLES[activeRole].userName;
      if (existing.seller !== currentUser) {
        return { ok: false, error: 'Solo puedes editar tus propias ventas.' };
      }
      if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
        return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
      }
      if (!trimmedReason) {
        return { ok: false, error: 'Debes indicar el motivo de la edición.' };
      }
      const restrictedChanged =
        (updated.bookId ?? '') !== (existing.bookId ?? '') ||
        updated.itemsCount !== existing.itemsCount ||
        (updated.paymentMethod ?? 'Efectivo') !== (existing.paymentMethod ?? 'Efectivo') ||
        updated.channel !== existing.channel ||
        updated.date !== existing.date ||
        (updated.time ?? '') !== (existing.time ?? '') ||
        updated.status !== existing.status ||
        updated.unitPrice !== existing.unitPrice ||
        updated.total !== existing.total;

      if (restrictedChanged) {
        return {
          ok: false,
          error:
            'El rol Ventas solo puede editar nombre, DNI y notas directamente. Para cambiar libro, cantidad o forma de pago debes solicitar aprobación a Administración o Gerencia.',
        };
      }

      const restrictedUpdate: SalesOrder = {
        ...existing,
        customer: updated.customer.trim() || existing.customer,
        dni: updated.dni?.trim() || undefined,
        notes: updated.notes?.trim() || undefined,
      };
      const diff = buildSaleDiff(existing, restrictedUpdate);
      if (!diff) {
        return { ok: false, error: 'No se realizaron cambios en nombre, DNI ni notas.' };
      }
      setSalesOrders((prev) =>
        prev.map((o) => (o.id === restrictedUpdate.id ? restrictedUpdate : o))
      );
      appendAuditLogs([
        {
          area: 'Ventas',
          action: 'Venta editada (datos de cliente/notas)',
          target: existing.code,
          previousValue: diff.previousValue,
          newValue: `${diff.newValue} · Motivo: ${trimmedReason}`,
        },
      ]);
      return { ok: true };
    }

    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }

    const oldBookId = existing.bookId;
    const newBookId = updated.bookId;
    let normalizedOrder: SalesOrder = { ...updated, createdAt: existing.createdAt };
    const pendingLogs: Array<Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>> = [];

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
          pendingLogs.push({
            area: 'Inventario',
            action: 'Stock ajustado por edición de venta',
            target: target.title,
            previousValue: `Stock: ${target.stock} u.`,
            newValue: `Stock: ${nextStock} u. (${existing.code})`,
          });
        }
        // Conservar siempre el precio original cuando no se cambia el libro
        const preservedUnitPrice =
          existing.unitPrice !== undefined
            ? existing.unitPrice
            : existing.itemsCount > 0
              ? Number((existing.total / existing.itemsCount).toFixed(2))
              : target.price;
        normalizedOrder = {
          ...updated,
          bookTitle: existing.bookTitle ?? target.title,
          unitPrice: preservedUnitPrice,
          total: Number((updated.itemsCount * preservedUnitPrice).toFixed(2)),
          createdAt: existing.createdAt,
        };
      }
    } else if (oldBookId !== newBookId) {
      const newTarget = newBookId ? books.find((b) => b.id === newBookId) : undefined;
      const oldTarget = oldBookId ? books.find((b) => b.id === oldBookId) : undefined;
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
      if (oldTarget) {
        pendingLogs.push({
          area: 'Inventario',
          action: 'Stock devuelto por cambio de obra',
          target: oldTarget.title,
          previousValue: `Stock: ${oldTarget.stock} u.`,
          newValue: `Stock: ${oldTarget.stock + existing.itemsCount} u. (${existing.code})`,
        });
      }
      if (newTarget) {
        pendingLogs.push({
          area: 'Inventario',
          action: 'Stock descontado por cambio de obra',
          target: newTarget.title,
          previousValue: `Stock: ${newTarget.stock} u.`,
          newValue: `Stock: ${newTarget.stock - updated.itemsCount} u. (${existing.code})`,
        });
        normalizedOrder = {
          ...updated,
          bookTitle: newTarget.title,
          unitPrice: newTarget.price,
          total: Number((updated.itemsCount * newTarget.price).toFixed(2)),
          createdAt: existing.createdAt,
        };
      }
    }

    pushUndoSnapshot(`Venta editada: ${existing.code}`, 'Ventas');
    setSalesOrders((prev) => prev.map((o) => (o.id === normalizedOrder.id ? normalizedOrder : o)));
    const diff = buildSaleDiff(existing, normalizedOrder);
    if (diff) {
      pendingLogs.unshift({
        area: 'Ventas',
        action: 'Venta editada',
        target: existing.code,
        previousValue: diff.previousValue,
        newValue: trimmedReason ? `${diff.newValue} · Motivo: ${trimmedReason}` : diff.newValue,
        approvedBy: `${ROLES[activeRole].userName} (${ROLES[activeRole].label})`,
      });
    }
    appendAuditLogs(pendingLogs);
    return { ok: true };
  };

  const handleCancelSale = (
    id: string,
    reason: string
  ): { ok: boolean; error?: string; restoredUnits?: number; bookTitle?: string } => {
    if (activeRole === 'ventas') {
      return {
        ok: false,
        error:
          'El rol Ventas no puede anular ventas directamente. Solicita aprobación de Administración o Gerencia indicando el motivo.',
      };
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
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }

    pushUndoSnapshot(`Venta anulada: ${existing.code}`, 'Ventas');

    let restoredUnits: number | undefined;
    let bookTitle: string | undefined;
    const pendingLogs: Array<Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>> = [];

    const approverText = `${ROLES[activeRole].userName} (${ROLES[activeRole].label})`;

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
        pendingLogs.push({
          area: 'Inventario',
          action: 'Stock devuelto por anulación',
          target: target.title,
          previousValue: `Stock: ${target.stock} u.`,
          newValue: `Stock: ${nextStock} u. (${existing.code})`,
          approvedBy: approverText,
        });
      }
    }

    const cancelledAt = formatAuditTimestamp();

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
    pendingLogs.unshift({
      area: 'Ventas',
      action: 'Venta anulada',
      target: existing.code,
      previousValue: `Estado: ${existing.status} · ${formatCurrency(existing.total)}`,
      newValue: `Estado: Anulada · Motivo: ${trimmedReason}`,
      approvedBy: approverText,
    });
    appendAuditLogs(pendingLogs);
    return { ok: true, restoredUnits, bookTitle };
  };

  const handleCreateSaleRequest = (payload: {
    saleId: string;
    type: 'edit' | 'cancel';
    reason: string;
    proposedBookId?: string;
    proposedItemsCount?: number;
    proposedPaymentMethod?: string;
  }): { ok: boolean; error?: string } => {
    const trimmedReason = payload.reason.trim();
    if (!trimmedReason) {
      return { ok: false, error: 'Debes indicar el motivo de la solicitud.' };
    }
    const existing = salesOrders.find((o) => o.id === payload.saleId);
    if (!existing) {
      return { ok: false, error: 'La venta seleccionada no existe.' };
    }
    if (existing.status === 'Anulada') {
      return { ok: false, error: 'Esta venta ya fue anulada.' };
    }
    if (activeRole === 'ventas' && existing.seller !== ROLES[activeRole].userName) {
      return { ok: false, error: 'Solo puedes enviar solicitudes sobre tus propias ventas.' };
    }
    const duplicate = saleRequests.find(
      (r) => r.saleId === existing.id && r.status === 'Pendiente'
    );
    if (duplicate) {
      return {
        ok: false,
        error: 'Ya existe una solicitud pendiente de aprobación para esta venta.',
      };
    }

    const currentBook = existing.bookId ? books.find((b) => b.id === existing.bookId) : undefined;
    const prevSummary = `${existing.bookTitle ?? currentBook?.title ?? 'Sin obra'} · ${existing.itemsCount} u. · ${existing.paymentMethod ?? 'Efectivo'} · ${formatCurrency(existing.total)}`;

    let proposedBookId = existing.bookId;
    let proposedBookTitle = existing.bookTitle;
    let proposedItemsCount = existing.itemsCount;
    let proposedPaymentMethod = existing.paymentMethod ?? 'Efectivo';
    let proposedUnitPrice = existing.unitPrice;
    let proposedTotal = existing.total;
    let proposedSummary = 'Anulación de la venta y devolución de stock';

    if (payload.type === 'edit') {
      proposedBookId = payload.proposedBookId ?? existing.bookId;
      proposedItemsCount = Math.max(
        1,
        Math.floor(payload.proposedItemsCount ?? existing.itemsCount)
      );
      proposedPaymentMethod = payload.proposedPaymentMethod ?? existing.paymentMethod ?? 'Efectivo';
      const targetBook = proposedBookId ? books.find((b) => b.id === proposedBookId) : undefined;
      if (!targetBook) {
        return { ok: false, error: 'Selecciona una obra válida del inventario.' };
      }
      const sameBook = proposedBookId === existing.bookId;
      if (!sameBook && proposedItemsCount > targetBook.stock) {
        return {
          ok: false,
          error: `Stock insuficiente en "${targetBook.title}" (disponible: ${targetBook.stock} u.).`,
        };
      }
      if (sameBook && proposedItemsCount - existing.itemsCount > targetBook.stock) {
        return {
          ok: false,
          error: `Stock insuficiente para aumentar a ${proposedItemsCount} u. (adicional disponible: ${targetBook.stock} u.).`,
        };
      }
      const changedAnything =
        proposedBookId !== existing.bookId ||
        proposedItemsCount !== existing.itemsCount ||
        proposedPaymentMethod !== (existing.paymentMethod ?? 'Efectivo');
      if (!changedAnything) {
        return {
          ok: false,
          error: 'Modifica el libro, la cantidad o la forma de pago antes de solicitar aprobación.',
        };
      }
      proposedBookTitle = sameBook ? existing.bookTitle ?? targetBook.title : targetBook.title;
      proposedUnitPrice = sameBook
        ? existing.unitPrice !== undefined
          ? existing.unitPrice
          : existing.itemsCount > 0
            ? Number((existing.total / existing.itemsCount).toFixed(2))
            : targetBook.price
        : targetBook.price;
      proposedTotal = Number((proposedItemsCount * proposedUnitPrice).toFixed(2));
      proposedSummary = `${proposedBookTitle} · ${proposedItemsCount} u. · ${proposedPaymentMethod} · ${formatCurrency(proposedTotal)}`;
    }

    const request: SaleChangeRequest = {
      id: `sr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      saleId: existing.id,
      saleCode: existing.code,
      type: payload.type,
      requestedBy: ROLES[activeRole].userName,
      requestedByRole: activeRole,
      requestedAt: formatAuditTimestamp(),
      reason: trimmedReason,
      status: 'Pendiente',
      proposedBookId,
      proposedBookTitle,
      proposedItemsCount,
      proposedPaymentMethod,
      proposedUnitPrice,
      proposedTotal,
      previousSummary: prevSummary,
      proposedSummary,
    };

    setSaleRequests((prev) => [request, ...prev]);
    appendAuditLogs([
      {
        area: 'Ventas',
        action:
          payload.type === 'cancel'
            ? 'Solicitud de anulación enviada'
            : 'Solicitud de cambio enviada',
        target: existing.code,
        previousValue: prevSummary,
        newValue: `${proposedSummary} · Motivo: ${trimmedReason}`,
        approvedBy: 'Pendiente de aprobación',
      },
    ]);
    return { ok: true };
  };

  const handleApproveSaleRequest = (requestId: string): { ok: boolean; error?: string } => {
    if (activeRole !== 'admin' && activeRole !== 'gerencia') {
      return {
        ok: false,
        error: 'Solo Administración o Gerencia pueden aprobar solicitudes.',
      };
    }
    const req = saleRequests.find((r) => r.id === requestId);
    if (!req) {
      return { ok: false, error: 'La solicitud ya no existe.' };
    }
    if (req.status !== 'Pendiente') {
      return { ok: false, error: 'Esta solicitud ya fue revisada.' };
    }
    const existing = salesOrders.find((o) => o.id === req.saleId);
    if (!existing) {
      return { ok: false, error: 'La venta asociada ya no existe.' };
    }
    if (existing.status === 'Anulada') {
      return { ok: false, error: 'La venta asociada ya fue anulada previamente.' };
    }

    const approver = ROLES[activeRole];
    const approverText = `${approver.userName} (${approver.label})`;
    const reviewedAt = formatAuditTimestamp();

    if (req.type === 'cancel') {
      pushUndoSnapshot(`Solicitud aprobada (anulación ${existing.code})`, 'Ventas');
      const pendingLogs: Array<Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>> = [];

      if (existing.bookId) {
        const target = books.find((b) => b.id === existing.bookId);
        if (target) {
          const nextStock = target.stock + existing.itemsCount;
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
          pendingLogs.push({
            area: 'Inventario',
            action: 'Stock devuelto por anulación aprobada',
            target: target.title,
            previousValue: `Stock: ${target.stock} u.`,
            newValue: `Stock: ${nextStock} u. (${existing.code})`,
            approvedBy: approverText,
          });
        }
      }

      setSalesOrders((prev) =>
        prev.map((o) =>
          o.id === existing.id
            ? {
                ...o,
                status: 'Anulada',
                cancellationReason: req.reason,
                cancelledAt: reviewedAt,
              }
            : o
        )
      );

      pendingLogs.unshift({
        area: 'Ventas',
        action: 'Anulación aprobada',
        target: existing.code,
        previousValue: req.previousSummary,
        newValue: `Estado: Anulada · Solicitó: ${req.requestedBy} · Motivo: ${req.reason}`,
        approvedBy: approverText,
      });
      appendAuditLogs(pendingLogs);
    } else {
      const oldBookId = existing.bookId;
      const newBookId = req.proposedBookId ?? existing.bookId;
      const nextQty = req.proposedItemsCount ?? existing.itemsCount;
      const nextPayment = req.proposedPaymentMethod ?? existing.paymentMethod ?? 'Efectivo';
      const pendingLogs: Array<Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>> = [];
      let normalizedOrder: SalesOrder = {
        ...existing,
        paymentMethod: nextPayment,
        itemsCount: nextQty,
        createdAt: existing.createdAt,
      };

      if (newBookId && oldBookId === newBookId) {
        const target = books.find((b) => b.id === newBookId);
        if (!target) {
          return { ok: false, error: 'La obra ya no existe en el inventario.' };
        }
        const delta = nextQty - existing.itemsCount;
        if (delta > target.stock) {
          return {
            ok: false,
            error: `Stock insuficiente para aprobar el aumento (disponible adicional: ${target.stock} u.).`,
          };
        }
        pushUndoSnapshot(`Solicitud aprobada (edición ${existing.code})`, 'Ventas');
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
          pendingLogs.push({
            area: 'Inventario',
            action: 'Stock ajustado por cambio aprobado',
            target: target.title,
            previousValue: `Stock: ${target.stock} u.`,
            newValue: `Stock: ${nextStock} u. (${existing.code})`,
            approvedBy: approverText,
          });
        }
        const preservedPrice =
          existing.unitPrice !== undefined
            ? existing.unitPrice
            : existing.itemsCount > 0
              ? Number((existing.total / existing.itemsCount).toFixed(2))
              : target.price;
        normalizedOrder = {
          ...normalizedOrder,
          unitPrice: preservedPrice,
          total: Number((nextQty * preservedPrice).toFixed(2)),
        };
      } else if (oldBookId !== newBookId) {
        const newTarget = newBookId ? books.find((b) => b.id === newBookId) : undefined;
        const oldTarget = oldBookId ? books.find((b) => b.id === oldBookId) : undefined;
        if (!newTarget) {
          return { ok: false, error: 'La nueva obra ya no existe en el inventario.' };
        }
        if (nextQty > newTarget.stock) {
          return {
            ok: false,
            error: `Stock insuficiente en "${newTarget.title}" (disponible: ${newTarget.stock} u.).`,
          };
        }
        pushUndoSnapshot(`Solicitud aprobada (cambio de obra ${existing.code})`, 'Ventas');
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
            if (b.id === newTarget.id) {
              const deducted = b.stock - nextQty;
              return {
                ...b,
                stock: deducted,
                soldThisMonth: b.soldThisMonth + nextQty,
                status: computeBookStatus(deducted, b.minStock),
              };
            }
            return b;
          })
        );
        if (oldTarget) {
          pendingLogs.push({
            area: 'Inventario',
            action: 'Stock devuelto por cambio de obra aprobado',
            target: oldTarget.title,
            previousValue: `Stock: ${oldTarget.stock} u.`,
            newValue: `Stock: ${oldTarget.stock + existing.itemsCount} u. (${existing.code})`,
            approvedBy: approverText,
          });
        }
        pendingLogs.push({
          area: 'Inventario',
          action: 'Stock descontado por cambio de obra aprobado',
          target: newTarget.title,
          previousValue: `Stock: ${newTarget.stock} u.`,
          newValue: `Stock: ${newTarget.stock - nextQty} u. (${existing.code})`,
          approvedBy: approverText,
        });
        normalizedOrder = {
          ...normalizedOrder,
          bookId: newTarget.id,
          bookTitle: newTarget.title,
          unitPrice: newTarget.price,
          total: Number((nextQty * newTarget.price).toFixed(2)),
        };
      } else {
        pushUndoSnapshot(`Solicitud aprobada (edición ${existing.code})`, 'Ventas');
      }

      setSalesOrders((prev) =>
        prev.map((o) => (o.id === normalizedOrder.id ? normalizedOrder : o))
      );
      const diff = buildSaleDiff(existing, normalizedOrder);
      pendingLogs.unshift({
        area: 'Ventas',
        action: 'Cambio de venta aprobado',
        target: existing.code,
        previousValue: diff?.previousValue ?? req.previousSummary,
        newValue: `${diff?.newValue ?? req.proposedSummary} · Solicitó: ${req.requestedBy} · Motivo: ${req.reason}`,
        approvedBy: approverText,
      });
      appendAuditLogs(pendingLogs);
    }

    setSaleRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Aprobada',
              reviewedBy: approver.userName,
              reviewedByRoleLabel: approver.label,
              reviewedAt,
            }
          : r
      )
    );
    return { ok: true };
  };

  const handleRejectSaleRequest = (
    requestId: string,
    rejectionReason: string
  ): { ok: boolean; error?: string } => {
    if (activeRole !== 'admin' && activeRole !== 'gerencia') {
      return {
        ok: false,
        error: 'Solo Administración o Gerencia pueden rechazar solicitudes.',
      };
    }
    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      return { ok: false, error: 'Indica el motivo del rechazo.' };
    }
    const req = saleRequests.find((r) => r.id === requestId);
    if (!req) {
      return { ok: false, error: 'La solicitud ya no existe.' };
    }
    if (req.status !== 'Pendiente') {
      return { ok: false, error: 'Esta solicitud ya fue revisada.' };
    }
    const approver = ROLES[activeRole];
    const approverText = `Rechazado por ${approver.userName} (${approver.label})`;
    const reviewedAt = formatAuditTimestamp();

    setSaleRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rechazada',
              reviewedBy: approver.userName,
              reviewedByRoleLabel: approver.label,
              reviewedAt,
              rejectionReason: trimmed,
            }
          : r
      )
    );
    appendAuditLogs([
      {
        area: 'Ventas',
        action:
          req.type === 'cancel'
            ? 'Solicitud de anulación rechazada'
            : 'Solicitud de cambio rechazada',
        target: req.saleCode,
        previousValue: req.previousSummary,
        newValue: `Rechazada · Solicitó: ${req.requestedBy} · Motivo rechazo: ${trimmed}`,
        approvedBy: approverText,
      },
    ]);
    return { ok: true };
  };

  const handleAddCustomer = (customer: Customer) => {
    const stampedCustomer: Customer = {
      ...customer,
      createdAt: customer.createdAt ?? Date.now(),
    };
    pushUndoSnapshot(`Cliente registrado: ${stampedCustomer.name}`, 'Clientes');
    setCustomers((prev) => [stampedCustomer, ...prev]);
    appendAuditLogs([
      {
        area: 'Clientes',
        action: 'Cliente registrado',
        target: stampedCustomer.name,
        previousValue: '—',
        newValue: `DNI: ${stampedCustomer.taxId} · Tel: ${stampedCustomer.phone} · ${stampedCustomer.segment} · ${stampedCustomer.city}`,
      },
    ]);
  };

  const handleUpdateCustomer = (updated: Customer): { ok: boolean; error?: string } => {
    const existing = customers.find((c) => c.id === updated.id);
    if (!existing) {
      return { ok: false, error: 'El cliente ya no existe.' };
    }
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }
    const preserved: Customer = { ...updated, createdAt: existing.createdAt };
    const diff = buildCustomerDiff(existing, preserved);
    pushUndoSnapshot(`Cliente editado: ${existing.name}`, 'Clientes');
    setCustomers((prev) => prev.map((c) => (c.id === preserved.id ? preserved : c)));
    if (diff) {
      appendAuditLogs([
        {
          area: 'Clientes',
          action: 'Cliente editado',
          target: preserved.name,
          previousValue: diff.previousValue,
          newValue: diff.newValue,
        },
      ]);
    }
    return { ok: true };
  };

  const handleDeleteCustomer = (id: string): { ok: boolean; error?: string } => {
    const existing = customers.find((c) => c.id === id);
    if (!existing) {
      return { ok: false, error: 'El cliente ya no existe.' };
    }
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }
    pushUndoSnapshot(`Cliente eliminado: ${existing.name}`, 'Clientes');
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    appendAuditLogs([
      {
        area: 'Clientes',
        action: 'Cliente eliminado',
        target: existing.name,
        previousValue: `DNI: ${existing.taxId} · Tel: ${existing.phone} · ${existing.segment}`,
        newValue: 'Eliminado del directorio',
      },
    ]);
    return { ok: true };
  };

  const handleAddSupplier = (supplier: Supplier) => {
    if (activeRole === 'ventas') return;
    const stampedSupplier: Supplier = {
      ...supplier,
      createdAt: supplier.createdAt ?? Date.now(),
    };
    pushUndoSnapshot(`Proveedor registrado: ${stampedSupplier.name}`, 'Proveedores');
    setSuppliers((prev) => [stampedSupplier, ...prev]);
    appendAuditLogs([
      {
        area: 'Proveedores',
        action: 'Proveedor registrado',
        target: stampedSupplier.name,
        previousValue: '—',
        newValue: `${stampedSupplier.personType} · ${stampedSupplier.documentType}: ${stampedSupplier.taxId} · ${stampedSupplier.category} · ${stampedSupplier.city}`,
      },
    ]);
  };

  const handleUpdateSupplier = (updated: Supplier): { ok: boolean; error?: string } => {
    if (activeRole === 'ventas') {
      return { ok: false, error: 'El rol Ventas no tiene permiso para editar proveedores.' };
    }
    const existing = suppliers.find((s) => s.id === updated.id);
    if (!existing) {
      return { ok: false, error: 'El proveedor ya no existe.' };
    }
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }
    const preserved: Supplier = { ...updated, createdAt: existing.createdAt };
    const diff = buildSupplierDiff(existing, preserved);
    pushUndoSnapshot(`Proveedor editado: ${existing.name}`, 'Proveedores');
    setSuppliers((prev) => prev.map((s) => (s.id === preserved.id ? preserved : s)));
    if (diff) {
      appendAuditLogs([
        {
          area: 'Proveedores',
          action: 'Proveedor editado',
          target: preserved.name,
          previousValue: diff.previousValue,
          newValue: diff.newValue,
        },
      ]);
    }
    return { ok: true };
  };

  const handleDeleteSupplier = (id: string): { ok: boolean; error?: string } => {
    if (activeRole === 'ventas') {
      return { ok: false, error: 'El rol Ventas no tiene permiso para eliminar proveedores.' };
    }
    const existing = suppliers.find((s) => s.id === id);
    if (!existing) {
      return { ok: false, error: 'El proveedor ya no existe.' };
    }
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }
    pushUndoSnapshot(`Proveedor eliminado: ${existing.name}`, 'Proveedores');
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    appendAuditLogs([
      {
        area: 'Proveedores',
        action: 'Proveedor eliminado',
        target: existing.name,
        previousValue: `${existing.personType} · ${existing.documentType}: ${existing.taxId} · ${existing.category}`,
        newValue: 'Eliminado del directorio',
      },
    ]);
    return { ok: true };
  };

  const handleAddPurchase = (order: PurchaseOrder) => {
    const stampedOrder: PurchaseOrder = {
      ...order,
      time: order.time ?? formatTimeLabel(),
      createdAt: order.createdAt ?? Date.now(),
    };
    pushUndoSnapshot(`Compra registrada: ${stampedOrder.code}`, 'Compras');
    setPurchases((prev) => [stampedOrder, ...prev]);
  };

  const handleUpdatePurchase = (updated: PurchaseOrder): { ok: boolean; error?: string } => {
    const existing = purchases.find((p) => p.id === updated.id);
    if (!existing) {
      return { ok: false, error: 'La orden de compra ya no existe.' };
    }
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }
    const preserved: PurchaseOrder = { ...updated, createdAt: existing.createdAt };
    pushUndoSnapshot(`Compra editada: ${existing.code}`, 'Compras');
    setPurchases((prev) => prev.map((p) => (p.id === preserved.id ? preserved : p)));
    return { ok: true };
  };

  const handleDeletePurchase = (id: string): { ok: boolean; error?: string } => {
    const existing = purchases.find((p) => p.id === id);
    if (!existing) {
      return { ok: false, error: 'La orden de compra ya no existe.' };
    }
    if (!canModifyRecord(activeRole, existing.createdAt, Date.now())) {
      return { ok: false, error: EDIT_WINDOW_EXPIRED_MESSAGE };
    }
    pushUndoSnapshot(`Compra eliminada: ${existing.code}`, 'Compras');
    setPurchases((prev) => prev.filter((p) => p.id !== id));
    return { ok: true };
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
            nowMs={nowMs}
            books={books}
            onBooksChange={handleBooksChange}
            onLogAudit={handleLogInventoryAudit}
            filterPreset={inventoryFilterPreset}
          />
        );
      case 'compras':
        return (
          <ComprasView
            activeRole={activeRole}
            nowMs={nowMs}
            books={books}
            suppliers={suppliers}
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
            nowMs={nowMs}
            books={books}
            salesOrders={salesOrders}
            saleRequests={saleRequests}
            onRegisterSale={handleRegisterSale}
            onAddManualSale={handleAddManualSale}
            onUpdateSale={handleUpdateSale}
            onCancelSale={handleCancelSale}
            onCreateSaleRequest={handleCreateSaleRequest}
            onApproveSaleRequest={handleApproveSaleRequest}
            onRejectSaleRequest={handleRejectSaleRequest}
          />
        );
      case 'solicitudes':
        return (
          <SolicitudesView
            activeRole={activeRole}
            saleRequests={saleRequests}
            onApproveSaleRequest={handleApproveSaleRequest}
            onRejectSaleRequest={handleRejectSaleRequest}
          />
        );
      case 'clientes':
        return (
          <ClientesView
            activeRole={activeRole}
            nowMs={nowMs}
            customers={customers}
            onAddCustomer={handleAddCustomer}
            onUpdateCustomer={handleUpdateCustomer}
            onDeleteCustomer={handleDeleteCustomer}
          />
        );
      case 'proveedores':
        if (activeRole === 'ventas') {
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
        return (
          <ProveedoresView
            activeRole={activeRole}
            nowMs={nowMs}
            suppliers={suppliers}
            onAddSupplier={handleAddSupplier}
            onUpdateSupplier={handleUpdateSupplier}
            onDeleteSupplier={handleDeleteSupplier}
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
      case 'historial':
        if (activeRole === 'ventas') {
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
        return <HistorialView entries={auditLogs} />;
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

  const latestUndo = undoStack[0] ?? null;
  const canShowUndoBar = Boolean(
    activeRole !== 'ventas' &&
      latestUndo &&
      !undoBannerDismissed &&
      canModifyRecord(activeRole, latestUndo.createdAt, nowMs)
  );
  const undoRemainingMins =
    latestUndo && activeRole === 'ventas'
      ? getRemainingEditMinutes(latestUndo.createdAt, nowMs)
      : null;

  const pendingRequestsCount =
    activeRole === 'ventas'
      ? saleRequests.filter(
          (r) => r.status === 'Pendiente' && r.requestedBy === ROLES.ventas.userName
        ).length
      : saleRequests.filter((r) => r.status === 'Pendiente').length;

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
      pendingRequestsCount={pendingRequestsCount}
    >
      {renderModule()}

      {salePulse && (
        <div
          key={salePulse.id}
          role="status"
          aria-live="polite"
          className="sale-overlay-animate pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/20 backdrop-blur-[1.5px]"
        >
          <div className="sale-card-animate relative rounded-2xl border border-emerald-200/90 bg-white px-8 py-6 text-center shadow-2xl shadow-emerald-950/25">
            {/* Clipped sheen highlight sweep */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
              <div className="sale-sheen absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-emerald-200/45 to-transparent" />
            </div>

            {/* Dual shockwave rings + unclipped burst particles */}
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
              <span className="sale-ring-one absolute inset-0 rounded-full border-2 border-emerald-400" />
              <span className="sale-ring-two absolute inset-0 rounded-full border-2 border-amber-300" />

              {[
                { angle: '0deg', dist: '78px', color: 'bg-emerald-500', size: 'h-2.5 w-2.5', delay: '60ms' },
                { angle: '30deg', dist: '68px', color: 'bg-amber-400', size: 'h-2 w-2', delay: '90ms' },
                { angle: '60deg', dist: '82px', color: 'bg-blue-500', size: 'h-2.5 w-2.5', delay: '70ms' },
                { angle: '90deg', dist: '72px', color: 'bg-emerald-400', size: 'h-2 w-2', delay: '110ms' },
                { angle: '120deg', dist: '80px', color: 'bg-amber-500', size: 'h-2.5 w-2.5', delay: '80ms' },
                { angle: '150deg', dist: '66px', color: 'bg-sky-400', size: 'h-2 w-2', delay: '120ms' },
                { angle: '180deg', dist: '78px', color: 'bg-emerald-500', size: 'h-2.5 w-2.5', delay: '75ms' },
                { angle: '210deg', dist: '68px', color: 'bg-amber-400', size: 'h-2 w-2', delay: '105ms' },
                { angle: '240deg', dist: '82px', color: 'bg-blue-500', size: 'h-2.5 w-2.5', delay: '65ms' },
                { angle: '270deg', dist: '72px', color: 'bg-emerald-400', size: 'h-2 w-2', delay: '115ms' },
                { angle: '300deg', dist: '80px', color: 'bg-amber-500', size: 'h-2.5 w-2.5', delay: '85ms' },
                { angle: '330deg', dist: '66px', color: 'bg-sky-400', size: 'h-2 w-2', delay: '100ms' },
              ].map((p, idx) => (
                <span
                  key={idx}
                  className={`sale-particle ${p.color} ${p.size}`}
                  style={
                    {
                      '--angle': p.angle,
                      '--dist': p.dist,
                      '--delay': p.delay,
                    } as CSSProperties
                  }
                />
              ))}

              <span className="sale-badge-animate relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-lg shadow-emerald-600/35">
                <svg
                  className="h-9 w-9"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path className="sale-check-path" d="M5 13l4 4L19 7" />
                </svg>
              </span>
            </div>

            <div className="relative mt-4">
              <p className="text-base font-bold tracking-tight text-slate-900">
                ¡Venta registrada!
              </p>
              <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
                {formatCurrency(salePulse.total)}
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums">
                Pedido {salePulse.code}
              </p>
            </div>
          </div>
        </div>
      )}

      {canShowUndoBar && latestUndo && (
        <div
          key={latestUndo.id}
          role="status"
          aria-live="polite"
          className="undo-bar-animate fixed bottom-16 left-1/2 z-50 flex w-[calc(100vw-2rem)] max-w-md items-center gap-3 overflow-hidden rounded-xl border border-slate-700 bg-[#0F172A] px-4 py-2.5 text-xs text-white shadow-2xl sm:bottom-5 sm:w-auto sm:min-w-[320px]"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{latestUndo.label}</p>
            {(undoError || undoRemainingMins !== null) && (
              <p className={`mt-0.5 text-[11px] ${undoError ? 'text-red-300' : 'text-slate-400'}`}>
                {undoError ?? `Disponible para deshacer por ${undoRemainingMins} min`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deshacer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUndoBannerDismissed(true);
              setUndoError(null);
            }}
            aria-label="Ocultar aviso de deshacer"
            className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-slate-800">
            <div className="undo-progress-bar h-full bg-blue-400" />
          </div>
        </div>
      )}
    </AppShell>
  );
}
