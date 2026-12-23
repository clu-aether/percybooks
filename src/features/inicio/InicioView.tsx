import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookPlus,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  ShoppingCart,
  Upload,
} from 'lucide-react';
import {
  downloadBookInfoJson,
  searchBookCoversOnline,
  searchBookInfoOnline,
} from '../../lib/bookCoverSearch';
import type { BookCoverCandidate, BookMetadataCandidate } from '../../lib/bookCoverSearch';
import { ROLES } from '../../config/navigation';
import { formatCurrency, formatDateWithTime, formatNumber } from '../../lib/formatters';
import type { Book, ModuleId, SalesOrder, UserRole } from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';
import { BookCover } from '../../components/ui/BookCover';
import { SlideOverForm } from '../../components/ui/SlideOverForm';
import { SaleConfirmModal } from '../../components/ui/SaleConfirmModal';
import type { SaleConfirmSummary } from '../../components/ui/SaleConfirmModal';

const WORK_TYPES: NonNullable<Book['workType']>[] = ['Novela', 'Manga', 'Cómic'];

const CATEGORIES: Book['category'][] = [
  'Literatura',
  'Negocios',
  'Historia',
  'Infantil y Juvenil',
  'Académico',
  'Arte y Diseño',
  'Manga y Cómics',
];

function computeStockStatus(stock: number, minStock: number): Book['status'] {
  if (stock <= 0) return 'Agotado';
  if (stock <= minStock) return 'Stock bajo';
  return 'Disponible';
}

function mapGenreToCategory(rawGenre: string, fallback: Book['category']): Book['category'] {
  const g = rawGenre.toLowerCase();
  if (g.includes('business') || g.includes('negocio') || g.includes('econom') || g.includes('financ')) {
    return 'Negocios';
  }
  if (g.includes('histor')) return 'Historia';
  if (g.includes('juvenil') || g.includes('child') || g.includes('infantil') || g.includes('kids')) {
    return 'Infantil y Juvenil';
  }
  if (g.includes('art') || g.includes('design') || g.includes('diseño') || g.includes('arquitect')) {
    return 'Arte y Diseño';
  }
  if (g.includes('educa') || g.includes('science') || g.includes('ciencia') || g.includes('academ') || g.includes('text')) {
    return 'Académico';
  }
  if (g.includes('fiction') || g.includes('literat') || g.includes('novel') || g.includes('poetry') || g.includes('poes')) {
    return 'Literatura';
  }
  return fallback;
}

export interface InicioViewProps {
  activeRole: UserRole;
  books: Book[];
  salesOrders: SalesOrder[];
  onNavigate: (module: ModuleId) => void;
  onOpenInventoryFilter: (tab: string) => void;
  onAddBook: (book: Book) => void;
  onRegisterSale: (params: {
    bookId: string;
    quantity: number;
    customer: string;
    dni?: string;
    channel: SalesOrder['channel'];
    paymentMethod?: string;
    notes?: string;
  }) => { ok: boolean; error?: string; orderCode?: string; remainingStock?: number };
}

interface QuickBookForm {
  workType: NonNullable<Book['workType']>;
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  storeLocation: string;
  publishedYear: string;
  genre: string;
  description: string;
  category: Book['category'];
  cost: string;
  price: string;
  stock: string;
  minStock: string;
  coverUrl: string;
  seriesName: string;
  volumeNumber: string;
  comicUniverse: string;
  mainCharacter: string;
  issueNumber: string;
}

const EMPTY_QUICK_BOOK: QuickBookForm = {
  workType: 'Novela',
  title: '',
  author: '',
  isbn: '',
  publisher: '',
  storeLocation: '',
  publishedYear: '',
  genre: '',
  description: '',
  category: 'Literatura',
  cost: '12.00',
  price: '24.00',
  stock: '20',
  minStock: '10',
  coverUrl: '',
  seriesName: '',
  volumeNumber: '',
  comicUniverse: 'Marvel',
  mainCharacter: '',
  issueNumber: '',
};

export function InicioView({
  activeRole,
  books,
  salesOrders,
  onNavigate,
  onOpenInventoryFilter,
  onAddBook,
  onRegisterSale,
}: InicioViewProps) {
  const isSalesRole = activeRole === 'ventas';
  const canEditInventory = !isSalesRole;
  const currentSellerName = ROLES[activeRole].userName;
  const [bookDrawerOpen, setBookDrawerOpen] = useState(false);
  const [saleDrawerOpen, setSaleDrawerOpen] = useState(false);
  const [priceStockQuery, setPriceStockQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Quick book form state + online search
  const [bookForm, setBookForm] = useState<QuickBookForm>(EMPTY_QUICK_BOOK);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [metaSearching, setMetaSearching] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaCandidates, setMetaCandidates] = useState<BookMetadataCandidate[]>([]);
  const [selectedMeta, setSelectedMeta] = useState<BookMetadataCandidate | null>(null);
  const [coverSearching, setCoverSearching] = useState(false);
  const [coverSearchError, setCoverSearchError] = useState<string | null>(null);
  const [coverCandidates, setCoverCandidates] = useState<BookCoverCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<BookCoverCandidate | null>(null);

  // Manual sale autocomplete state (retail individual buyers)
  const activeBooks = useMemo(() => books.filter((b) => !b.hidden), [books]);
  const [saleSearchQuery, setSaleSearchQuery] = useState('');
  const [saleDropdownOpen, setSaleDropdownOpen] = useState(false);
  const [saleBookId, setSaleBookId] = useState<string>('');
  const [saleQty, setSaleQty] = useState<string>('1');
  const [saleCustomer, setSaleCustomer] = useState<string>('');
  const [saleDni, setSaleDni] = useState<string>('');
  const [saleChannel, setSaleChannel] = useState<SalesOrder['channel']>('Tienda física');
  const [salePaymentMethod, setSalePaymentMethod] = useState<string>('Efectivo');
  const [saleNotes, setSaleNotes] = useState<string>('');
  const [pendingSaleConfirm, setPendingSaleConfirm] = useState<{
    bookId: string;
    quantity: number;
    customer: string;
    dni?: string;
    channel: SalesOrder['channel'];
    paymentMethod: string;
    notes?: string;
    summary: SaleConfirmSummary;
  } | null>(null);
  const [saleError, setSaleError] = useState<string | null>(null);
  const saleAutocompleteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        saleAutocompleteRef.current &&
        !saleAutocompleteRef.current.contains(e.target as Node)
      ) {
        setSaleDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!canEditInventory) {
      setBookDrawerOpen(false);
    }
  }, [canEditInventory]);

  const selectedSaleBook = useMemo(
    () => activeBooks.find((b) => b.id === saleBookId) ?? null,
    [activeBooks, saleBookId]
  );

  const recommendedBooks = useMemo(() => {
    const q = saleSearchQuery.trim().toLowerCase();
    if (!q) return activeBooks.slice(0, 6);
    return activeBooks
      .filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [activeBooks, saleSearchQuery]);

  const activeSalesOrders = useMemo(
    () => salesOrders.filter((o) => o.status !== 'Anulada'),
    [salesOrders]
  );

  const pendingOrders = useMemo(
    () => activeSalesOrders.filter((o) => o.status === 'Pendiente' || o.status === 'En preparación'),
    [activeSalesOrders]
  );

  const lowStockBooks = useMemo(
    () => activeBooks.filter((b) => b.stock <= b.minStock),
    [activeBooks]
  );

  const monthSalesTotal = useMemo(
    () => activeSalesOrders.reduce((sum, o) => sum + o.total, 0),
    [activeSalesOrders]
  );

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayLabel = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);

  const sellerTodaySales = useMemo(
    () =>
      salesOrders.filter((o) => {
        const isToday = o.saleDateIso ? o.saleDateIso === todayIso : o.date === todayLabel;
        return isToday && o.seller === currentSellerName;
      }),
    [salesOrders, todayIso, todayLabel, currentSellerName]
  );

  const sellerTodayActiveSales = useMemo(
    () => sellerTodaySales.filter((o) => o.status !== 'Anulada'),
    [sellerTodaySales]
  );

  const sellerTodayTotal = useMemo(
    () => sellerTodayActiveSales.reduce((sum, o) => sum + o.total, 0),
    [sellerTodayActiveSales]
  );

  const priceStockResults = useMemo(() => {
    const q = priceStockQuery.trim().toLowerCase();
    if (!q) return activeBooks.slice(0, 8);
    return activeBooks
      .filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          (b.seriesName ?? '').toLowerCase().includes(q) ||
          (b.mainCharacter ?? '').toLowerCase().includes(q) ||
          (b.comicSeries ?? '').toLowerCase().includes(q) ||
          (b.storeLocation ?? '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [activeBooks, priceStockQuery]);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback(null), 5500);
  };

  const resetBookOnlineStates = () => {
    setMetaSearching(false);
    setMetaError(null);
    setMetaCandidates([]);
    setSelectedMeta(null);
    setCoverSearching(false);
    setCoverSearchError(null);
    setCoverCandidates([]);
    setSelectedCandidate(null);
  };

  const openBookDrawer = () => {
    if (!canEditInventory) return;
    setBookForm(EMPTY_QUICK_BOOK);
    resetBookOnlineStates();
    setBookDrawerOpen(true);
  };

  const applyMetadataCandidate = (cand: BookMetadataCandidate) => {
    setSelectedMeta(cand);
    setBookForm((prev) => ({
      ...prev,
      title: cand.title || prev.title,
      author: cand.author || prev.author,
      publisher: cand.publisher || prev.publisher,
      publishedYear: cand.publishedYear || prev.publishedYear,
      genre: cand.genre || prev.genre,
      isbn: cand.isbn || prev.isbn,
      description: cand.description || prev.description,
      category: cand.genre ? mapGenreToCategory(cand.genre, prev.category) : prev.category,
      coverUrl: cand.coverUrl || prev.coverUrl,
    }));
    if (cand.coverUrl) {
      setSelectedCandidate({
        title: cand.title,
        author: cand.author || 'Autor no especificado',
        source: cand.source,
        pageUrl: cand.pageUrl,
        coverUrl: cand.coverUrl,
      });
    }
  };

  const handleSearchBookInfoOnline = async () => {
    if (!bookForm.title.trim() && !bookForm.isbn.trim()) {
      setMetaError('Escribe primero el nombre del libro o ISBN para buscar su información.');
      return;
    }

    setMetaSearching(true);
    setMetaError(null);
    setMetaCandidates([]);

    try {
      const results = await searchBookInfoOnline({
        title: bookForm.title,
        author: bookForm.author,
        isbn: bookForm.isbn,
      });

      if (results.length === 0) {
        setMetaError(
          'No se encontró información para ese libro en Google Books ni Open Library.'
        );
        return;
      }

      setMetaCandidates(results);
      applyMetadataCandidate(results[0]);
    } catch {
      setMetaError('No se pudo conectar con los catálogos externos desde este entorno.');
    } finally {
      setMetaSearching(false);
    }
  };

  const handleSearchCoverOnline = async () => {
    if (!bookForm.title.trim() && !bookForm.isbn.trim()) {
      setCoverSearchError('Ingresa el título o ISBN del libro para buscar su portada.');
      return;
    }

    setCoverSearching(true);
    setCoverSearchError(null);
    setCoverCandidates([]);

    try {
      const candidates = await searchBookCoversOnline({
        title: bookForm.title,
        author: bookForm.author,
        isbn: bookForm.isbn,
      });

      if (candidates.length === 0) {
        setCoverSearchError(
          'No se encontraron portadas para este título/ISBN. Puedes subir una imagen local.'
        );
        return;
      }

      setCoverCandidates(candidates);
      setSelectedCandidate(candidates[0]);
      setBookForm((prev) => ({ ...prev, coverUrl: candidates[0].coverUrl }));
    } catch {
      setCoverSearchError(
        'No se pudo consultar el servicio de portadas desde este entorno. Puedes subir una imagen local.'
      );
    } finally {
      setCoverSearching(false);
    }
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBookForm((prev) => ({ ...prev, coverUrl: reader.result as string }));
        setSelectedCandidate(null);
        setCoverSearchError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const openSaleDrawer = () => {
    setSaleError(null);
    setSaleSearchQuery('');
    setSaleBookId('');
    setSaleDropdownOpen(false);
    setSaleQty('1');
    setSaleCustomer('');
    setSaleDni('');
    setSaleChannel('Tienda física');
    setSaleDrawerOpen(true);
  };

  const handleSelectSaleBook = (book: Book) => {
    setSaleBookId(book.id);
    setSaleSearchQuery(book.title);
    setSaleDropdownOpen(false);
    setSaleError(null);
  };

  const handleQuickBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditInventory) return;
    if (!bookForm.title.trim() || !bookForm.isbn.trim()) return;

    const stockNum = Math.max(0, Math.floor(Number(bookForm.stock) || 0));
    const minStockNum = Math.max(0, Math.floor(Number(bookForm.minStock) || 0));
    const costNum = Math.max(0, Number(bookForm.cost) || 0);
    const priceNum = Math.max(0, Number(bookForm.price) || 0);

    const newBook: Book = {
      id: `bk-local-${Date.now()}`,
      title: bookForm.title.trim(),
      author: bookForm.author.trim() || 'Por asignar',
      isbn: bookForm.isbn.trim(),
      publisher: bookForm.publisher.trim() || 'Editorial demo',
      workType: bookForm.workType,
      storeLocation: bookForm.storeLocation.trim() || undefined,
      seriesName: bookForm.workType === 'Manga' ? bookForm.seriesName.trim() || undefined : undefined,
      volumeNumber:
        bookForm.workType === 'Manga' && bookForm.volumeNumber !== ''
          ? Math.max(0, Number(bookForm.volumeNumber))
          : undefined,
      comicUniverse:
        bookForm.workType === 'Cómic'
          ? (bookForm.comicUniverse as Book['comicUniverse'])
          : undefined,
      mainCharacter:
        bookForm.workType === 'Cómic' ? bookForm.mainCharacter.trim() || undefined : undefined,
      issueNumber:
        bookForm.workType === 'Cómic' && bookForm.issueNumber !== ''
          ? Math.max(0, Number(bookForm.issueNumber))
          : undefined,
      publishedYear: bookForm.publishedYear.trim() || undefined,
      genre: bookForm.genre.trim() || undefined,
      description: bookForm.description.trim() || undefined,
      category: bookForm.category,
      format: 'Tapa blanda',
      cost: costNum,
      price: priceNum,
      stock: stockNum,
      minStock: minStockNum,
      soldThisMonth: 0,
      coverUrl: bookForm.coverUrl || undefined,
      spineColor: '#1E40AF',
      status: computeStockStatus(stockNum, minStockNum),
      createdAt: Date.now(),
    };

    onAddBook(newBook);
    setBookDrawerOpen(false);
    setBookForm(EMPTY_QUICK_BOOK);
    resetBookOnlineStates();
    showFeedback(
      'success',
      `Libro "${newBook.title}" registrado correctamente en Inventario (${newBook.stock} u. disponibles).`
    );
  };

  const handleSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaleError(null);

    if (!selectedSaleBook) {
      setSaleError('Busca y selecciona un libro de la lista de recomendaciones.');
      return;
    }

    const qtyNum = Math.floor(Number(saleQty));
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setSaleError('Ingresa una cantidad vendida válida mayor a cero.');
      return;
    }

    if (qtyNum > selectedSaleBook.stock) {
      setSaleError(
        `No se puede registrar la venta porque el stock no coincide con la cantidad vendida (stock disponible: ${selectedSaleBook.stock} u., cantidad ingresada: ${qtyNum} u.).`
      );
      return;
    }

    const customer = saleCustomer.trim() || 'Cliente mostrador';
    const dni = saleDni.trim() || undefined;
    const notes = saleNotes.trim() || undefined;

    setPendingSaleConfirm({
      bookId: selectedSaleBook.id,
      quantity: qtyNum,
      customer,
      dni,
      channel: saleChannel,
      paymentMethod: salePaymentMethod,
      notes,
      summary: {
        bookTitle: selectedSaleBook.title,
        unitPrice: selectedSaleBook.price,
        quantity: qtyNum,
        currentStock: selectedSaleBook.stock,
        customer,
        dni,
        channel: saleChannel,
        paymentMethod: salePaymentMethod,
        notes,
      },
    });
  };

  const handleConfirmQuickSale = () => {
    if (!pendingSaleConfirm) return;
    const { summary, ...payload } = pendingSaleConfirm;
    const result = onRegisterSale(payload);
    setPendingSaleConfirm(null);

    if (!result.ok) {
      setSaleError(result.error ?? 'No se pudo registrar la venta.');
      return;
    }

    setSaleDrawerOpen(false);
    setSaleSearchQuery('');
    setSaleBookId('');
    setSaleQty('1');
    setSaleCustomer('');
    setSaleDni('');
    setSalePaymentMethod('Efectivo');
    setSaleNotes('');
    showFeedback(
      'success',
      `Venta ${result.orderCode} registrada: se descontaron ${payload.quantity} u. de "${summary.bookTitle}" (stock restante: ${result.remainingStock} u.).`
    );
  };

  const previewQty = Math.max(0, Math.floor(Number(saleQty) || 0));
  const previewTotal = selectedSaleBook ? previewQty * selectedSaleBook.price : 0;
  const exceedsStock = Boolean(selectedSaleBook && previewQty > selectedSaleBook.stock);

  return (
    <div className="space-y-6">
      {isSalesRole ? (
        <>
          <PageHeader
            meta={`${currentSellerName} · ${todayLabel}`}
            title="Inicio"
            description="Consulta precios y stock al instante, registra nuevas ventas y revisa tus ventas de hoy."
            actions={
              <button
                type="button"
                onClick={openSaleDrawer}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] whitespace-nowrap cursor-pointer"
              >
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                <span>Nueva venta</span>
              </button>
            }
          />

          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-red-200 bg-red-50/80 text-red-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Buscador de precio y stock (sin costos) */}
            <div
              id="seller-price-stock-search"
              className="rounded-xl border border-slate-200 bg-white xl:col-span-7"
            >
              <div className="border-b border-slate-100 px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Buscador de precio y stock
                    </h2>
                    <p className="text-xs text-slate-500">
                      Busca por título, autor, ISBN, serie, personaje o ubicación en tienda
                    </p>
                  </div>
                </div>
                <div className="relative mt-3">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={priceStockQuery}
                    onChange={(e) => setPriceStockQuery(e.target.value)}
                    placeholder="Buscar libro, manga o cómic..."
                    aria-label="Buscar precio y stock"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
                  />
                </div>
              </div>

              {priceStockResults.length === 0 ? (
                <p className="px-5 py-10 text-center text-xs text-slate-500">
                  No se encontraron obras que coincidan con &ldquo;{priceStockQuery}&rdquo;.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {priceStockResults.map((book) => (
                    <li
                      key={book.id}
                      className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50/60"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <BookCover
                          title={book.title}
                          author={book.author}
                          coverUrl={book.coverUrl}
                          spineColor={book.spineColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {book.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {book.author}
                            {book.storeLocation ? ` · ${book.storeLocation}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-5 text-right">
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">Precio</p>
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(book.price)}
                          </p>
                        </div>
                        <div className="min-w-[78px]">
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {book.stock} u.
                          </p>
                          <StatusText label={book.status} tone={getStatusTone(book.status)} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Ventas del día del vendedor con su total */}
            <div className="rounded-xl border border-slate-200 bg-white xl:col-span-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
                <div className="flex items-start gap-2.5">
                  <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Mis ventas de hoy ({sellerTodayActiveSales.length})
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{todayLabel}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('ventas')}
                        className="font-medium text-[#1E40AF] hover:underline cursor-pointer"
                      >
                        Editar o anular en Ventas
                      </button>
                    </div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] font-medium text-slate-400">Total del día</p>
                  <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(sellerTodayTotal)}
                  </p>
                </div>
              </div>

              {sellerTodaySales.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-xs text-slate-500">
                    Aún no registraste ventas hoy.
                  </p>
                  <button
                    type="button"
                    onClick={openSaleDrawer}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Registrar nueva venta</span>
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {sellerTodaySales.map((order) => {
                    const isCancelled = order.status === 'Anulada';
                    return (
                      <li
                        key={order.id}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/60"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-slate-900">
                              {order.code}
                            </span>
                            <span className="text-xs text-slate-500">· {order.channel}</span>
                            {order.time && (
                              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                · {order.time}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-sm font-medium text-slate-800">
                            {order.customer}
                          </p>
                          {order.bookTitle && (
                            <p className="truncate text-xs text-slate-500">
                              {order.bookTitle} ({order.itemsCount} u.)
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-0.5">
                          <span
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              isCancelled ? 'text-slate-400 line-through' : 'text-slate-900'
                            }`}
                          >
                            {formatCurrency(order.total)}
                          </span>
                          <StatusText label={order.status} tone={getStatusTone(order.status)} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <PageHeader
            meta="Panel rápido · Datos de demostración"
            title="Inicio"
            description="Resumen operativo inmediato, pedidos pendientes por atender y accesos rápidos para registrar libros o ventas."
            actions={
              <div className="flex flex-wrap items-center gap-2.5">
                {canEditInventory && (
                  <button
                    type="button"
                    onClick={openBookDrawer}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <BookPlus className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                    <span>Nuevo libro</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openSaleDrawer}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] whitespace-nowrap"
                >
                  <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                  <span>Registrar venta</span>
                </button>
              </div>
            }
          />

          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-red-200 bg-red-50/80 text-red-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Compact Dashboard Summary */}
          <section aria-label="Resumen rápido">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Pedidos por atender"
                value={String(pendingOrders.length)}
                context="Pendientes y en preparación"
                onClick={() => onNavigate('ventas')}
              />
              <StatCard
                label="Ventas vigentes (demo)"
                value={formatCurrency(monthSalesTotal)}
                context={`${activeSalesOrders.length} ventas vigentes`}
                onClick={() => onNavigate('ventas')}
              />
              <StatCard
                label="Obras en inventario"
                value={String(activeBooks.length)}
                context={`${formatNumber(activeBooks.reduce((s, b) => s + b.stock, 0))} ejemplares en stock`}
                onClick={() => onOpenInventoryFilter('Todos')}
              />
              <StatCard
                label="Stock bajo o agotado"
                value={String(lowStockBooks.length)}
                context="Ver solo obras con stock crítico"
                onClick={() => onOpenInventoryFilter('Stock crítico')}
              />
            </div>
          </section>

          {/* Quick Operations Row */}
          <section className={`grid grid-cols-1 gap-4 ${canEditInventory ? 'md:grid-cols-2' : ''}`}>
            {canEditInventory && (
              <button
                type="button"
                onClick={openBookDrawer}
                className="group flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#1E40AF]/40 hover:bg-blue-50/20"
              >
                <div className="space-y-1">
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-[#1E40AF]">
                    <BookPlus className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <h2 className="pt-1 text-base font-semibold text-slate-900">
                    Registro rápido de libro
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-500">
                    Busca los datos y la portada en internet por título o ISBN y agrega el libro directamente al inventario.
                  </p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E40AF]" />
              </button>
            )}

            <button
              type="button"
              onClick={openSaleDrawer}
              className="group flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#1E40AF]/40 hover:bg-blue-50/20"
            >
              <div className="space-y-1">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#1E40AF]/10 text-[#1E40AF]">
                  <ShoppingCart className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <h2 className="pt-1 text-base font-semibold text-slate-900">
                  Registrar venta manual
                </h2>
                <p className="text-xs leading-relaxed text-slate-500">
                  Escribe el nombre del libro para seleccionarlo rápido, ingresa los datos del cliente y se descontará del stock.
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E40AF]" />
            </button>
          </section>

          {/* Quick Dashboard Previews: Pending Orders & Low Stock */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white xl:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <ClipboardList className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Pedidos por atender ({pendingOrders.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Órdenes pendientes o en preparación que requieren seguimiento
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('ventas')}
                  className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
                >
                  Ver ventas
                </button>
              </div>

              {pendingOrders.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">
                  No hay pedidos pendientes por atender en este momento.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {pendingOrders.map((order) => (
                    <li
                      key={order.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {order.code}
                          </span>
                          <span className="text-xs text-slate-500 tabular-nums">
                            · {order.channel} · {formatDateWithTime(order.date, order.time)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-sm font-medium text-slate-800">
                          {order.customer}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(order.total)}
                        </span>
                        <StatusText label={order.status} tone={getStatusTone(order.status)} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3">
                <span className="text-xs text-slate-500">
                  ¿Necesitas el detalle completo con gráficos?
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:underline"
                >
                  <span>Ir al Dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white xl:col-span-5">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Atención de stock
                  </h2>
                  <p className="text-xs text-slate-500">
                    Obras con stock bajo o agotadas
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInventoryFilter('Stock crítico')}
                  className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
                >
                  Ver todas
                </button>
              </div>

              {lowStockBooks.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">
                  Todas las obras en inventario tienen existencias sobre el mínimo.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {lowStockBooks.slice(0, 5).map((book) => (
                    <li
                      key={book.id}
                      className="flex items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <BookCover
                          title={book.title}
                          author={book.author}
                          coverUrl={book.coverUrl}
                          spineColor={book.spineColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {book.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">{book.author}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {book.stock} u.
                        </span>
                        <StatusText label={book.status} tone={getStatusTone(book.status)} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}

      {/* Quick Register New Book Slide-Over with Online Metadata & Cover Preview/Search */}
      <SlideOverForm
        open={bookDrawerOpen}
        onClose={() => {
          setBookDrawerOpen(false);
          resetBookOnlineStates();
        }}
        title="Registrar nueva obra"
        subtitle="Agrega novelas, mangas o cómics con sus datos clave."
      >
        <form onSubmit={handleQuickBookSubmit} className="space-y-4">
          {/* Tipo de obra selector */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-700">Categoría principal</label>
            <div className="grid grid-cols-3 gap-2">
              {WORK_TYPES.map((type) => {
                const active = bookForm.workType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      setBookForm((prev) => ({
                        ...prev,
                        workType: type,
                        category:
                          type !== 'Novela' && prev.category === 'Literatura'
                            ? 'Manga y Cómics'
                            : prev.category,
                      }))
                    }
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1E40AF] bg-[#1E40AF] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>

            {bookForm.workType === 'Manga' && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-blue-100 bg-blue-50/50 p-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Serie (Obra)
                  </label>
                  <input
                    type="text"
                    value={bookForm.seriesName}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, seriesName: e.target.value }))}
                    placeholder="Ej. One Piece"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    N.º de Tomo (numérico)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={bookForm.volumeNumber}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, volumeNumber: e.target.value }))}
                    placeholder="Ej. 1, 2, 10"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {bookForm.workType === 'Cómic' && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-blue-100 bg-blue-50/50 p-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Universo / Sello
                  </label>
                  <select
                    value={bookForm.comicUniverse}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, comicUniverse: e.target.value }))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                  >
                    <option value="Marvel">Marvel</option>
                    <option value="DC">DC</option>
                    <option value="Image">Image</option>
                    <option value="Cómic Europeo">Cómic Europeo</option>
                    <option value="Independiente">Independiente</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Personaje / Grupo
                  </label>
                  <input
                    type="text"
                    value={bookForm.mainCharacter}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, mainCharacter: e.target.value }))}
                    placeholder="Ej. Batman"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    N.º Entrega
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={bookForm.issueNumber}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, issueNumber: e.target.value }))}
                    placeholder="Ej. 1"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Online Metadata Lookup Bar */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/75 p-3.5">
            <label className="block text-xs font-medium text-slate-800">
              Título de la obra * (o busca su información en internet)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                required
                type="text"
                value={bookForm.title}
                onChange={(e) => setBookForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ej. Cien años de soledad"
                className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
              <button
                type="button"
                disabled={metaSearching}
                onClick={handleSearchBookInfoOnline}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                {metaSearching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{metaSearching ? 'Buscando...' : 'Buscar datos'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Completa automáticamente autor, año, género, editorial, ISBN y portada.
            </p>

            {metaError && (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {metaError}
              </p>
            )}

            {selectedMeta && (
              <div className="space-y-2 rounded-md border border-blue-200 bg-blue-50/60 p-2.5 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    Datos extraídos de <strong>{selectedMeta.source}</strong>
                    {selectedMeta.publishedYear ? ` · ${selectedMeta.publishedYear}` : ''}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadBookInfoJson({
                          title: bookForm.title || 'libro',
                          author: bookForm.author,
                          publishedYear: bookForm.publishedYear,
                          genre: bookForm.genre,
                          category: bookForm.category,
                          publisher: bookForm.publisher,
                          isbn: bookForm.isbn,
                          description: bookForm.description,
                          coverUrl: bookForm.coverUrl,
                          source: selectedMeta.source,
                          pageUrl: selectedMeta.pageUrl,
                        })
                      }
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
                    >
                      <Download className="h-3 w-3" />
                      <span>JSON</span>
                    </button>
                    <a
                      href={selectedMeta.pageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#1E40AF] hover:underline"
                    >
                      <span>Fuente</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {metaCandidates.length > 1 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {metaCandidates.slice(0, 4).map((cand, idx) => (
                      <button
                        key={`${cand.source}-${cand.title}-${idx}`}
                        type="button"
                        onClick={() => applyMetadataCandidate(cand)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                          selectedMeta === cand
                            ? 'bg-[#1E40AF] text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {cand.publishedYear || `#${idx + 1}`} ·{' '}
                        {cand.author ? cand.author.split(',')[0] : cand.source}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cover Preview & Online Search */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-start gap-4">
              <BookCover
                title={bookForm.title || 'Sin título'}
                author={bookForm.author || 'Autor'}
                coverUrl={bookForm.coverUrl || undefined}
                spineColor="#1E40AF"
                size="md"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs font-medium text-slate-800">Vista previa de portada</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Subir imagen</span>
                  </button>
                  <button
                    type="button"
                    disabled={coverSearching}
                    onClick={handleSearchCoverOnline}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-60"
                  >
                    {coverSearching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{coverSearching ? 'Buscando...' : 'Buscar en internet'}</span>
                  </button>
                  {bookForm.coverUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setBookForm((prev) => ({ ...prev, coverUrl: '' }));
                        setSelectedCandidate(null);
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
                    >
                      Quitar
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Extrae portadas desde Google Books u Open Library.
                </p>
              </div>
            </div>

            {coverSearchError && (
              <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {coverSearchError}
              </p>
            )}

            {selectedCandidate && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs text-slate-700">
                <span className="truncate">
                  Portada de <strong>{selectedCandidate.source}</strong> · {selectedCandidate.title}
                </span>
                <a
                  href={selectedCandidate.pageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[#1E40AF] hover:underline"
                >
                  <span>Fuente</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {coverCandidates.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {coverCandidates.map((cand) => (
                  <button
                    key={cand.coverUrl}
                    type="button"
                    onClick={() => {
                      setSelectedCandidate(cand);
                      setBookForm((prev) => ({ ...prev, coverUrl: cand.coverUrl }));
                    }}
                    title={`${cand.title} (${cand.source})`}
                    className={`h-16 w-12 shrink-0 overflow-hidden rounded-md border-2 transition-colors ${
                      bookForm.coverUrl === cand.coverUrl
                        ? 'border-[#1E40AF]'
                        : 'border-transparent hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={cand.coverUrl}
                      alt={cand.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Autor</label>
              <input
                type="text"
                value={bookForm.author}
                onChange={(e) => setBookForm((prev) => ({ ...prev, author: e.target.value }))}
                placeholder="Nombre completo"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">ISBN *</label>
              <input
                required
                type="text"
                value={bookForm.isbn}
                onChange={(e) => setBookForm((prev) => ({ ...prev, isbn: e.target.value }))}
                placeholder="978-612-..."
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Categoría</label>
              <select
                value={bookForm.category}
                onChange={(e) =>
                  setBookForm((prev) => ({
                    ...prev,
                    category: e.target.value as Book['category'],
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Año</label>
              <input
                type="text"
                value={bookForm.publishedYear}
                onChange={(e) =>
                  setBookForm((prev) => ({ ...prev, publishedYear: e.target.value }))
                }
                placeholder="Ej. 2024"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Precio de compra (S/)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={bookForm.cost}
                onChange={(e) => setBookForm((prev) => ({ ...prev, cost: e.target.value }))}
                onBlur={() =>
                  setBookForm((prev) => ({
                    ...prev,
                    cost: Math.max(0, Number(prev.cost) || 0).toFixed(2),
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Precio de venta (S/)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={bookForm.price}
                onChange={(e) => setBookForm((prev) => ({ ...prev, price: e.target.value }))}
                onBlur={() =>
                  setBookForm((prev) => ({
                    ...prev,
                    price: Math.max(0, Number(prev.price) || 0).toFixed(2),
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Stock inicial
              </label>
              <input
                type="number"
                min="0"
                value={bookForm.stock}
                onChange={(e) => setBookForm((prev) => ({ ...prev, stock: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Stock mín.</label>
              <input
                type="number"
                min="0"
                value={bookForm.minStock}
                onChange={(e) => setBookForm((prev) => ({ ...prev, minStock: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Ubicación en tienda
            </label>
            <input
              type="text"
              value={bookForm.storeLocation}
              onChange={(e) =>
                setBookForm((prev) => ({ ...prev, storeLocation: e.target.value }))
              }
              placeholder="Ej. Pasillo B - Estante 3"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setBookDrawerOpen(false);
                resetBookOnlineStates();
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
            >
              Guardar libro
            </button>
          </div>
        </form>
      </SlideOverForm>

      {/* Quick Manual Sale Registration Slide-Over with Autocomplete Search & Retail Customer Fields */}
      <SlideOverForm
        open={saleDrawerOpen}
        onClose={() => {
          setSaleDrawerOpen(false);
          setSaleError(null);
        }}
        title="Registrar venta manual"
        subtitle="Escribe el título, autor o ISBN para seleccionar rápidamente el libro del inventario."
      >
        <form onSubmit={handleSaleSubmit} className="space-y-4">
          {/* Autocomplete Book Search */}
          <div ref={saleAutocompleteRef} className="relative">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Buscar libro del inventario *
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={saleSearchQuery}
                onFocus={() => setSaleDropdownOpen(true)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSaleSearchQuery(val);
                  setSaleDropdownOpen(true);
                  if (selectedSaleBook && selectedSaleBook.title !== val) {
                    setSaleBookId('');
                  }
                  setSaleError(null);
                }}
                placeholder="Escribe título, autor o ISBN..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>

            {saleDropdownOpen && (
              <div className="erp-scroll absolute left-0 right-0 top-[68px] z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                {recommendedBooks.length === 0 ? (
                  <p className="px-4 py-4 text-center text-xs text-slate-500">
                    No se encontraron obras activas que coincidan con «{saleSearchQuery}».
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recommendedBooks.map((book) => (
                      <li key={book.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectSaleBook(book)}
                          className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-blue-50/60"
                        >
                          <BookCover
                            title={book.title}
                            author={book.author}
                            coverUrl={book.coverUrl}
                            spineColor={book.spineColor}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {book.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {book.author} · Stock:{' '}
                              <span className={book.stock <= 0 ? 'font-semibold text-red-700' : 'font-medium text-slate-700'}>
                                {book.stock} u.
                              </span>
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(book.price)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {selectedSaleBook && (
            <div className="flex items-center gap-3.5 rounded-lg border border-slate-200 bg-slate-50/75 p-3">
              <BookCover
                title={selectedSaleBook.title}
                author={selectedSaleBook.author}
                coverUrl={selectedSaleBook.coverUrl}
                spineColor={selectedSaleBook.spineColor}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {selectedSaleBook.title}
                </p>
                <p className="text-xs text-slate-500">
                  Precio: {formatCurrency(selectedSaleBook.price)} · Stock actual:{' '}
                  <strong className={selectedSaleBook.stock <= 0 ? 'text-red-700' : 'text-slate-900'}>
                    {selectedSaleBook.stock} u.
                  </strong>
                </p>
              </div>
              <StatusText
                label={selectedSaleBook.status}
                tone={getStatusTone(selectedSaleBook.status)}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Cantidad vendida *
              </label>
              <input
                required
                type="number"
                min="1"
                step="1"
                value={saleQty}
                onChange={(e) => {
                  setSaleQty(e.target.value);
                  setSaleError(null);
                }}
                className={`h-10 w-full rounded-lg border px-3 font-mono text-sm focus:outline-none ${
                  exceedsStock
                    ? 'border-red-400 bg-red-50/40 text-red-900 focus:border-red-500'
                    : 'border-slate-200 focus:border-[#1E40AF]'
                }`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Canal de venta
              </label>
              <select
                value={saleChannel}
                onChange={(e) => setSaleChannel(e.target.value as SalesOrder['channel'])}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
              >
                <option value="Tienda física">Tienda física</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Web">Web</option>
                <option value="Referido">Referido</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Método de pago
              </label>
              <select
                value={salePaymentMethod}
                onChange={(e) => setSalePaymentMethod(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
              >
                <option>Efectivo</option>
                <option>Yape / Plin</option>
                <option>Tarjeta</option>
                <option>Transferencia</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Nombre del comprador (persona natural)
              </label>
              <input
                type="text"
                value={saleCustomer}
                onChange={(e) => setSaleCustomer(e.target.value)}
                placeholder="Ej. María López Quispe"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                DNI (opcional)
              </label>
              <input
                type="text"
                maxLength={8}
                value={saleDni}
                onChange={(e) => setSaleDni(e.target.value)}
                placeholder="72419832"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Notas (opcional)
            </label>
            <textarea
              rows={2}
              value={saleNotes}
              onChange={(e) => setSaleNotes(e.target.value)}
              placeholder="Observaciones de la venta..."
              className="w-full rounded-lg border border-slate-200 p-2.5 text-sm focus:border-[#1E40AF] focus:outline-none"
            />
          </div>

          {/* Live total */}
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3">
            <span className="text-xs font-medium text-slate-600">Total de la venta</span>
            <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {formatCurrency(previewTotal)}
            </span>
          </div>

          {(saleError || exceedsStock) && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {saleError ??
                  `No se puede registrar la venta porque el stock no coincide con la cantidad vendida (stock disponible: ${selectedSaleBook?.stock ?? 0} u., cantidad ingresada: ${previewQty} u.).`}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setSaleDrawerOpen(false);
                setSaleError(null);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
            >
              Revisar y confirmar
            </button>
          </div>
        </form>
      </SlideOverForm>

      <SaleConfirmModal
        open={Boolean(pendingSaleConfirm)}
        summary={pendingSaleConfirm?.summary ?? null}
        onCancel={() => setPendingSaleConfirm(null)}
        onConfirm={handleConfirmQuickSale}
      />
    </div>
  );
}
