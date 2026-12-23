import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Menu, Search, ChevronDown, Check, ArrowRight } from 'lucide-react';
import { NAV_ITEMS, ROLES } from '../../config/navigation';
import type { Book, Customer, ModuleId, NotificationItem, UserRole } from '../../types/erp';
import { PercyBooksLogo } from '../ui/PercyBooksLogo';

export interface TopBarProps {
  activeModule: ModuleId;
  activeRole: UserRole;
  books: Book[];
  customers: Customer[];
  onChangeRole: (role: UserRole) => void;
  onSelectModule: (id: ModuleId) => void;
  onOpenMobileMenu: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onNotificationClick: (item: NotificationItem) => void;
}

export function TopBar({
  activeModule,
  activeRole,
  books,
  customers,
  onChangeRole,
  onSelectModule,
  onOpenMobileMenu,
  notifications,
  onMarkAllRead,
  onNotificationClick,
}: TopBarProps) {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  const currentNav = NAV_ITEMS.find((item) => item.id === activeModule) ?? NAV_ITEMS[0];
  const currentRole = ROLES[activeRole];
  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) setRoleOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { modules: [], books: [], customers: [] };

    const modules = NAV_ITEMS.filter(
      (item) =>
        item.allowedRoles.includes(activeRole) &&
        (item.label.toLowerCase().includes(q) || item.description.toLowerCase().includes(q))
    ).slice(0, 4);

    const matchedBooks = books.filter(
      (b) =>
        !b.hidden &&
        (b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q))
    ).slice(0, 3);

    const matchedCustomers = customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.taxId.includes(q)
    ).slice(0, 2);

    return { modules, books: matchedBooks, customers: matchedCustomers };
  }, [query, activeRole, books, customers]);

  const hasResults =
    searchResults.modules.length > 0 ||
    searchResults.books.length > 0 ||
    searchResults.customers.length > 0;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:gap-6 sm:px-6 lg:px-8">
      {/* Left: mobile menu + breadcrumb */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú lateral"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center sm:hidden">
          <PercyBooksLogo className="h-7 w-auto rounded-md" />
        </div>

        <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
          <span className="font-medium text-slate-500 whitespace-nowrap">PercyBooks</span>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <span className="truncate font-semibold text-slate-900">{currentNav.shortLabel}</span>
        </div>
      </div>

      {/* Center: global search */}
      <div ref={searchRef} className="relative flex-1 max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onFocus={() => setSearchOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchOpen(true);
          }}
          placeholder="Buscar módulos, libros, ISBN o clientes..."
          aria-label="Buscador global del ERP"
          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1E40AF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
        />

        {searchOpen && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            {!hasResults ? (
              <p className="px-4 py-5 text-center text-xs text-slate-500">
                Sin coincidencias para «{query}».
              </p>
            ) : (
              <div className="erp-scroll max-h-80 overflow-y-auto divide-y divide-slate-100">
                {searchResults.modules.length > 0 && (
                  <div className="p-2">
                    <p className="px-2 pb-1 text-[11px] font-medium text-slate-500">Módulos</p>
                    {searchResults.modules.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectModule(item.id);
                          setSearchOpen(false);
                          setQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
                      >
                        <span className="truncate font-medium">{item.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.books.length > 0 && (
                  <div className="p-2">
                    <p className="px-2 pb-1 text-[11px] font-medium text-slate-500">Catálogo (Demo)</p>
                    {searchResults.books.map((book) => (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => {
                          onSelectModule('catalogo');
                          setSearchOpen(false);
                          setQuery('');
                        }}
                        className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                      >
                        <span className="truncate text-sm font-medium text-slate-800">{book.title}</span>
                        <span className="truncate text-xs text-slate-500 font-mono">
                          {book.isbn} · {book.author}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.customers.length > 0 && (
                  <div className="p-2">
                    <p className="px-2 pb-1 text-[11px] font-medium text-slate-500">Clientes (Demo)</p>
                    {searchResults.customers.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => {
                          onSelectModule('clientes');
                          setSearchOpen(false);
                          setQuery('');
                        }}
                        className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                      >
                        <span className="truncate text-sm font-medium text-slate-800">{customer.name}</span>
                        <span className="truncate text-xs text-slate-500">
                          {customer.segment} · {customer.city}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: notifications + role/profile switcher */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setRoleOpen(false);
            }}
            aria-label={`Notificaciones (${unreadCount} sin leer)`}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1E40AF] px-1 text-[10px] font-semibold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-11 z-40 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h3 className="text-xs font-semibold text-slate-900">Notificaciones (demo)</h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-xs font-medium text-[#1E40AF] hover:underline"
                  >
                    Marcar leídas
                  </button>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNotificationClick(item);
                      setNotifOpen(false);
                    }}
                    className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                      item.unread ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                      <span className="shrink-0 text-[11px] text-slate-500">{item.time}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">{item.detail}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Role & Profile selector */}
        <div ref={roleRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setRoleOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            className="flex h-9 items-center gap-2.5 rounded-lg border border-slate-200 bg-white pl-1.5 pr-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
          >
            <img
              src={currentRole.avatarUrl}
              alt={currentRole.userName}
              referrerPolicy="no-referrer"
              className="h-6 w-6 shrink-0 rounded-md object-cover"
            />
            <div className="hidden min-w-0 leading-tight md:block">
              <span className="block truncate text-xs font-semibold text-slate-900">
                {currentRole.label}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          </button>

          {roleOpen && (
            <div className="absolute right-0 top-11 z-40 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-xs font-semibold text-slate-900">{currentRole.userName}</p>
                <p className="text-[11px] text-slate-500">{currentRole.userTitle}</p>
              </div>
              <div className="p-2">
                <p className="px-2 pb-1.5 pt-1 text-[11px] font-medium text-slate-500">
                  Simular vista por rol
                </p>
                {(Object.keys(ROLES) as UserRole[]).map((roleKey) => {
                  const role = ROLES[roleKey];
                  const selected = roleKey === activeRole;
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => {
                        onChangeRole(roleKey);
                        setRoleOpen(false);
                      }}
                      className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        selected ? 'bg-slate-100 text-slate-900' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">{role.label}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                          {role.description}
                        </p>
                      </div>
                      {selected && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E40AF]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
