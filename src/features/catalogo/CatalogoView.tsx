import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadBookInfoJson,
  searchBookCoversOnline,
  searchBookInfoOnline,
} from '../../lib/bookCoverSearch';
import type { BookCoverCandidate, BookMetadataCandidate } from '../../lib/bookCoverSearch';
import { downloadBulkTemplateExcel, parseBulkInventoryFile } from '../../lib/bulkImport';
import { formatCurrency } from '../../lib/formatters';
import {
  EDIT_WINDOW_EXPIRED_MESSAGE,
  canModifyRecord,
  getRemainingEditMinutes,
} from '../../lib/editWindow';
import type {
  AuditLogEntry,
  Book,
  BookBindingFormat,
  ComicUniverse,
  MangaDemography,
  MangaEditionType,
  MangaSeriesStatus,
  UserRole,
} from '../../types/erp';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { FilterBar } from '../../components/ui/FilterBar';
import { DataTable } from '../../components/ui/DataTable';
import type { ColumnDef } from '../../components/ui/DataTable';
import { StatusText, getStatusTone } from '../../components/ui/StatusText';
import { BookCover } from '../../components/ui/BookCover';
import { SlideOverForm } from '../../components/ui/SlideOverForm';

const WORK_TYPES: NonNullable<Book['workType']>[] = ['Novela', 'Manga', 'Cómic'];

const BINDING_FORMATS: BookBindingFormat[] = ['Tapa blanda', 'Tapa dura', 'Grapa', 'Bolsillo'];

const MANGA_DEMOGRAPHIES: MangaDemography[] = ['Shonen', 'Seinen', 'Shojo', 'Josei', 'Kodomo'];

const MANGA_EDITION_TYPES: MangaEditionType[] = [
  'Tankobon',
  'Kanzenban',
  'Bunkoban',
  'Tomos dobles / 3 en 1',
];

const MANGA_SERIES_STATUSES: MangaSeriesStatus[] = ['En publicación', 'Finalizada'];

const COMIC_UNIVERSES: ComicUniverse[] = [
  'Marvel',
  'DC',
  'Image',
  'Cómic Europeo',
  'Independiente',
];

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

function buildBookDiff(
  prev: Book,
  next: Book
): { previousValue: string; newValue: string } | null {
  const prevParts: string[] = [];
  const nextParts: string[] = [];
  const compare = (label: string, a: string, b: string) => {
    if (a !== b) {
      prevParts.push(`${label}: ${a}`);
      nextParts.push(`${label}: ${b}`);
    }
  };

  compare('Título', prev.title, next.title);
  compare('Autor', prev.author, next.author);
  compare('ISBN', prev.isbn, next.isbn);
  compare('Tipo', prev.workType ?? 'Novela', next.workType ?? 'Novela');
  compare('Editorial', prev.publisher, next.publisher);
  compare('Ubicación', prev.storeLocation || '—', next.storeLocation || '—');
  compare('Compra', formatCurrency(prev.cost), formatCurrency(next.cost));
  compare('Venta', formatCurrency(prev.price), formatCurrency(next.price));
  compare('Stock', `${prev.stock} u.`, `${next.stock} u.`);
  compare('Stock mín.', `${prev.minStock} u.`, `${next.minStock} u.`);
  compare('Estado', prev.status, next.status);
  compare('Formato', prev.format, next.format);
  compare('Categoría', prev.category, next.category);
  compare('Año', prev.publishedYear || '—', next.publishedYear || '—');
  compare('Serie', prev.seriesName || prev.comicSeries || '—', next.seriesName || next.comicSeries || '—');
  compare(
    'Tomo/Entrega',
    prev.volumeNumber !== undefined
      ? `Tomo ${prev.volumeNumber}`
      : prev.issueNumber !== undefined
        ? `#${prev.issueNumber}`
        : '—',
    next.volumeNumber !== undefined
      ? `Tomo ${next.volumeNumber}`
      : next.issueNumber !== undefined
        ? `#${next.issueNumber}`
        : '—'
  );
  compare('Variante', prev.variantCover ? 'Sí' : 'No', next.variantCover ? 'Sí' : 'No');

  if (prevParts.length === 0) return null;
  return {
    previousValue: prevParts.join(' · '),
    newValue: nextParts.join(' · '),
  };
}

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

function formatWorkSubLabel(book: Book): string {
  if (book.workType === 'Manga') {
    return [
      'Manga',
      book.seriesName,
      book.volumeNumber !== undefined ? `Tomo ${book.volumeNumber}` : '',
      book.demography,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  if (book.workType === 'Cómic') {
    return [
      'Cómic',
      book.comicUniverse,
      book.comicSeries || book.mainCharacter,
      book.issueNumber !== undefined ? `#${book.issueNumber}` : '',
      book.variantCover ? 'Portada variante' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return [
    book.saga
      ? `${book.saga}${book.sagaNumber !== undefined ? ` #${book.sagaNumber}` : ''}`
      : '',
    book.edition,
  ]
    .filter(Boolean)
    .join(' · ');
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

interface BookFormState {
  // 1. Datos Base
  workType: NonNullable<Book['workType']>;
  title: string;
  isbn: string;
  publisher: string;
  category: Book['category'];
  format: BookBindingFormat;
  storeLocation: string;
  cost: string;
  price: string;
  stock: string;
  minStock: string;
  soldThisMonth: string;
  publishedYear: string;
  description: string;
  coverUrl: string;
  spineColor: string;
  // 2. Novela
  author: string;
  genre: string;
  saga: string;
  sagaNumber: string;
  edition: string;
  // 3. Manga
  seriesName: string;
  volumeNumber: string;
  demography: MangaDemography | '';
  mangaEditionType: MangaEditionType | '';
  seriesStatus: MangaSeriesStatus | '';
  // 4. Cómic
  comicUniverse: ComicUniverse | '';
  mainCharacter: string;
  comicSeries: string;
  comicVolume: string;
  issueNumber: string;
  storyArc: string;
  writer: string;
  artist: string;
  variantCover: boolean;
  variantCode: string;
}

const EMPTY_FORM: BookFormState = {
  workType: 'Novela',
  title: '',
  isbn: '',
  publisher: '',
  category: 'Literatura',
  format: 'Tapa blanda',
  storeLocation: '',
  cost: '12.00',
  price: '24.00',
  stock: '50',
  minStock: '20',
  soldThisMonth: '0',
  publishedYear: '',
  description: '',
  coverUrl: '',
  spineColor: '#1E40AF',
  // Novela
  author: '',
  genre: '',
  saga: '',
  sagaNumber: '',
  edition: '',
  // Manga
  seriesName: '',
  volumeNumber: '',
  demography: 'Shonen',
  mangaEditionType: 'Tankobon',
  seriesStatus: 'En publicación',
  // Cómic
  comicUniverse: 'DC',
  mainCharacter: '',
  comicSeries: '',
  comicVolume: '',
  issueNumber: '',
  storyArc: '',
  writer: '',
  artist: '',
  variantCover: false,
  variantCode: '',
};

export interface CatalogoViewProps {
  activeRole: UserRole;
  nowMs?: number;
  books: Book[];
  onBooksChange: React.Dispatch<React.SetStateAction<Book[]>>;
  onLogAudit?: (entry: Omit<AuditLogEntry, 'id' | 'date' | 'user' | 'roleLabel'>) => void;
  filterPreset?: { tab: string; token: number } | null;
}

export function CatalogoView({
  activeRole,
  nowMs = Date.now(),
  books,
  onBooksChange: setBooks,
  onLogAudit,
  filterPreset,
}: CatalogoViewProps) {
  const canEditInventory = activeRole !== 'ventas';
  const canViewCosts = activeRole !== 'ventas';
  const canModifyBook = (book: Book) =>
    canEditInventory && canModifyRecord(activeRole, book.createdAt, nowMs);

  // Catalog state
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todos');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');

  // Apply external filter preset (e.g. clicking "Stock bajo o agotado" from Inicio/Dashboard)
  useEffect(() => {
    if (filterPreset?.tab) {
      setCategory(filterPreset.tab);
      setSearch('');
    }
  }, [filterPreset?.token, filterPreset?.tab]);

  // Close edit/bulk drawers immediately if role switches to read-only ventas
  useEffect(() => {
    if (!canEditInventory) {
      setDrawerOpen(false);
      setBulkOpen(false);
      setEditingBookId(null);
      setConfirmDelete(false);
    }
  }, [canEditInventory]);

  // Click detail modal state
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Bulk import drawer state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFileName, setBulkFileName] = useState<string>('');
  const [bulkPreview, setBulkPreview] = useState<Book[]>([]);
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);
  const [bulkParsing, setBulkParsing] = useState(false);
  const bulkInputRef = useRef<HTMLInputElement>(null);

  // Create / Edit drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [form, setForm] = useState<BookFormState>(EMPTY_FORM);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Online cover search state
  const [coverSearching, setCoverSearching] = useState(false);
  const [coverSearchError, setCoverSearchError] = useState<string | null>(null);
  const [coverCandidates, setCoverCandidates] = useState<BookCoverCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<BookCoverCandidate | null>(null);

  // Online book metadata search state
  const [metaSearching, setMetaSearching] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaCandidates, setMetaCandidates] = useState<BookMetadataCandidate[]>([]);
  const [selectedMeta, setSelectedMeta] = useState<BookMetadataCandidate | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    if (!selectedBook) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBook(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedBook]);

  const handleToggleHideBook = (book: Book) => {
    if (!canEditInventory) return;
    if (!canModifyRecord(activeRole, book.createdAt, Date.now())) {
      showToast(EDIT_WINDOW_EXPIRED_MESSAGE);
      return;
    }
    const nextHidden = !book.hidden;
    setBooks((prev) =>
      prev.map((b) => (b.id === book.id ? { ...b, hidden: nextHidden } : b))
    );
    setSelectedBook((prev) => (prev && prev.id === book.id ? { ...prev, hidden: nextHidden } : prev));
    onLogAudit?.({
      area: 'Inventario',
      action: nextHidden ? 'Obra ocultada' : 'Obra visible',
      target: book.title,
      previousValue: nextHidden ? 'Visible en inventario' : 'Oculta del inventario',
      newValue: nextHidden ? 'Oculta del inventario' : 'Visible en inventario',
    });
    showToast(
      nextHidden
        ? `"${book.title}" fue ocultado del inventario activo. Puedes verlo en la pestaña "Ocultos".`
        : `"${book.title}" vuelve a estar visible en el inventario activo.`
    );
  };

  const handleDeleteBook = (book: Book) => {
    if (!canEditInventory) return;
    if (!canModifyRecord(activeRole, book.createdAt, Date.now())) {
      setConfirmDelete(false);
      showToast(EDIT_WINDOW_EXPIRED_MESSAGE);
      return;
    }
    setBooks((prev) => prev.filter((b) => b.id !== book.id));
    setSelectedBook(null);
    setConfirmDelete(false);
    onLogAudit?.({
      area: 'Inventario',
      action: 'Obra eliminada',
      target: book.title,
      previousValue: `Stock: ${book.stock} u. · Compra: ${formatCurrency(book.cost)} · Venta: ${formatCurrency(book.price)}`,
      newValue: 'Eliminada del catálogo',
    });
    showToast(`"${book.title}" fue eliminado del catálogo (vista previa local).`);
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const resetOnlineStates = () => {
    setCoverSearching(false);
    setCoverSearchError(null);
    setCoverCandidates([]);
    setSelectedCandidate(null);
    setMetaSearching(false);
    setMetaError(null);
    setMetaCandidates([]);
    setSelectedMeta(null);
  };

  const openCreateDrawer = () => {
    if (!canEditInventory) return;
    setSelectedBook(null);
    setEditingBookId(null);
    setForm(EMPTY_FORM);
    resetOnlineStates();
    setDrawerOpen(true);
  };

  const openEditDrawer = (book: Book) => {
    if (!canEditInventory) return;
    if (!canModifyRecord(activeRole, book.createdAt, Date.now())) {
      showToast(EDIT_WINDOW_EXPIRED_MESSAGE);
      return;
    }
    setSelectedBook(null);
    setEditingBookId(book.id);
    setForm({
      workType: book.workType ?? 'Novela',
      title: book.title,
      isbn: book.isbn,
      publisher: book.publisher,
      category: book.category,
      format: book.format,
      storeLocation: book.storeLocation ?? '',
      cost: book.cost.toFixed(2),
      price: book.price.toFixed(2),
      stock: String(book.stock),
      minStock: String(book.minStock),
      soldThisMonth: String(book.soldThisMonth),
      publishedYear: book.publishedYear ?? '',
      description: book.description ?? '',
      coverUrl: book.coverUrl ?? '',
      spineColor: book.spineColor,
      // Novela
      author: book.author,
      genre: book.genre ?? '',
      saga: book.saga ?? '',
      sagaNumber: book.sagaNumber !== undefined ? String(book.sagaNumber) : '',
      edition: book.edition ?? '',
      // Manga
      seriesName: book.seriesName ?? '',
      volumeNumber: book.volumeNumber !== undefined ? String(book.volumeNumber) : '',
      demography: book.demography ?? 'Shonen',
      mangaEditionType: book.mangaEditionType ?? 'Tankobon',
      seriesStatus: book.seriesStatus ?? 'En publicación',
      // Cómic
      comicUniverse: book.comicUniverse ?? 'DC',
      mainCharacter: book.mainCharacter ?? '',
      comicSeries: book.comicSeries ?? '',
      comicVolume: book.comicVolume ?? '',
      issueNumber: book.issueNumber !== undefined ? String(book.issueNumber) : '',
      storyArc: book.storyArc ?? '',
      writer: book.writer ?? '',
      artist: book.artist ?? '',
      variantCover: Boolean(book.variantCover),
      variantCode: book.variantCode ?? '',
    });
    resetOnlineStates();
    setDrawerOpen(true);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, coverUrl: reader.result as string }));
        setSelectedCandidate(null);
        setCoverSearchError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyMetadataCandidate = (cand: BookMetadataCandidate) => {
    setSelectedMeta(cand);
    setForm((prev) => ({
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
    if (!form.title.trim() && !form.isbn.trim()) {
      setMetaError('Escribe primero el nombre del libro o ISBN para buscar su información.');
      return;
    }

    setMetaSearching(true);
    setMetaError(null);
    setMetaCandidates([]);

    try {
      const results = await searchBookInfoOnline({
        title: form.title,
        author: form.author,
        isbn: form.isbn,
      });

      if (results.length === 0) {
        setMetaError(
          'No se encontró información para ese libro en Google Books ni Open Library. Verifica el título escrito.'
        );
        return;
      }

      setMetaCandidates(results);
      applyMetadataCandidate(results[0]);
    } catch {
      setMetaError(
        'No se pudo conectar con los catálogos externos desde este entorno.'
      );
    } finally {
      setMetaSearching(false);
    }
  };

  const handleSearchCoverOnline = async () => {
    if (!form.title.trim() && !form.isbn.trim()) {
      setCoverSearchError('Ingresa al menos el título o ISBN del libro para buscar su portada.');
      return;
    }

    setCoverSearching(true);
    setCoverSearchError(null);
    setCoverCandidates([]);

    try {
      const candidates = await searchBookCoversOnline({
        title: form.title,
        author: form.author,
        isbn: form.isbn,
      });

      if (candidates.length === 0) {
        setCoverSearchError(
          'No se encontraron portadas para este título/ISBN en Google Books ni Open Library. Puedes subir una imagen local.'
        );
        return;
      }

      setCoverCandidates(candidates);
      setSelectedCandidate(candidates[0]);
      setForm((prev) => ({ ...prev, coverUrl: candidates[0].coverUrl }));
    } catch {
      setCoverSearchError(
        'No se pudo consultar el servicio externo de portadas desde este entorno. Puedes cargar una imagen local.'
      );
    } finally {
      setCoverSearching(false);
    }
  };

  const handleDownloadFormJson = () => {
    downloadBookInfoJson({
      title: form.title || 'libro',
      author: form.author,
      publishedYear: form.publishedYear,
      genre: form.genre,
      category: form.category,
      publisher: form.publisher,
      isbn: form.isbn,
      description: form.description,
      coverUrl: form.coverUrl,
      source: selectedMeta?.source || 'PercyBooks',
      pageUrl: selectedMeta?.pageUrl,
    });
  };

  const handleSaveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditInventory) return;
    if (!form.title.trim() || !form.isbn.trim()) return;

    const stockNum = Math.max(0, Number(form.stock) || 0);
    const minStockNum = Math.max(0, Number(form.minStock) || 0);
    const priceNum = Math.max(0, Number(form.price) || 0);
    const costNum = Math.max(0, Number(form.cost) || 0);
    const soldNum = Math.max(0, Number(form.soldThisMonth) || 0);
    const status = computeStockStatus(stockNum, minStockNum);

    const isNovela = form.workType === 'Novela';
    const isManga = form.workType === 'Manga';
    const isComic = form.workType === 'Cómic';

    const effectiveAuthor = isComic
      ? [form.writer.trim(), form.artist.trim()].filter(Boolean).join(' / ') ||
        form.author.trim() ||
        'Por asignar'
      : form.author.trim() || 'Por asignar';

    const sharedFields = {
      title: form.title.trim(),
      isbn: form.isbn.trim(),
      author: effectiveAuthor,
      publisher: form.publisher.trim() || 'Editorial demo',
      workType: form.workType,
      category: form.category,
      format: form.format,
      storeLocation: form.storeLocation.trim() || undefined,
      cost: costNum,
      price: priceNum,
      stock: stockNum,
      minStock: minStockNum,
      soldThisMonth: soldNum,
      publishedYear: form.publishedYear.trim() || undefined,
      description: form.description.trim() || undefined,
      coverUrl: form.coverUrl || undefined,
      spineColor: form.spineColor,
      status,
      // 2. Novela
      genre: isNovela ? form.genre.trim() || undefined : undefined,
      saga: isNovela ? form.saga.trim() || undefined : undefined,
      sagaNumber: isNovela ? parseOptionalNumber(form.sagaNumber) : undefined,
      edition: isNovela ? form.edition.trim() || undefined : undefined,
      // 3. Manga
      seriesName: isManga ? form.seriesName.trim() || undefined : undefined,
      volumeNumber: isManga ? parseOptionalNumber(form.volumeNumber) : undefined,
      demography: isManga ? (form.demography || undefined) : undefined,
      mangaEditionType: isManga ? (form.mangaEditionType || undefined) : undefined,
      seriesStatus: isManga ? (form.seriesStatus || undefined) : undefined,
      // 4. Cómic
      comicUniverse: isComic ? (form.comicUniverse || undefined) : undefined,
      mainCharacter: isComic ? form.mainCharacter.trim() || undefined : undefined,
      comicSeries: isComic ? form.comicSeries.trim() || undefined : undefined,
      comicVolume: isComic ? form.comicVolume.trim() || undefined : undefined,
      issueNumber: isComic ? parseOptionalNumber(form.issueNumber) : undefined,
      storyArc: isComic ? form.storyArc.trim() || undefined : undefined,
      writer: isComic ? form.writer.trim() || undefined : undefined,
      artist: isComic ? form.artist.trim() || undefined : undefined,
      variantCover: isComic ? form.variantCover : undefined,
      variantCode:
        isComic && form.variantCover ? form.variantCode.trim() || undefined : undefined,
      volume: undefined,
      chapters: undefined,
    };

    if (editingBookId) {
      const previous = books.find((b) => b.id === editingBookId);
      if (previous && !canModifyRecord(activeRole, previous.createdAt, Date.now())) {
        showToast(EDIT_WINDOW_EXPIRED_MESSAGE);
        setDrawerOpen(false);
        setEditingBookId(null);
        return;
      }
      setBooks((prev) =>
        prev.map((b) => (b.id === editingBookId ? { ...b, ...sharedFields, createdAt: b.createdAt } : b))
      );
      if (previous) {
        const diff = buildBookDiff(previous, { ...previous, ...sharedFields });
        if (diff) {
          onLogAudit?.({
            area: 'Inventario',
            action: 'Obra editada',
            target: sharedFields.title,
            previousValue: diff.previousValue,
            newValue: diff.newValue,
          });
        }
      }
      showToast(
        `Cambios aplicados en "${form.title.trim()}" (vista previa local, sin guardar en servidor).`
      );
    } else {
      const createdAt = Date.now();
      const newBook: Book = {
        id: `bk-local-${createdAt}`,
        ...sharedFields,
        createdAt,
      };
      setBooks((prev) => [newBook, ...prev]);
      onLogAudit?.({
        area: 'Inventario',
        action: 'Obra registrada',
        target: newBook.title,
        previousValue: '—',
        newValue: `Stock: ${newBook.stock} u. · Compra: ${formatCurrency(newBook.cost)} · Venta: ${formatCurrency(newBook.price)}`,
      });
      showToast(
        `Obra "${newBook.title}" agregada en vista previa local (sin guardar en base de datos).`
      );
    }

    setDrawerOpen(false);
    setEditingBookId(null);
    resetOnlineStates();
  };

  const resetBulkState = () => {
    setBulkFileName('');
    setBulkPreview([]);
    setBulkErrors([]);
    setBulkParsing(false);
    if (bulkInputRef.current) {
      bulkInputRef.current.value = '';
    }
  };

  const handleBulkFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setBulkParsing(true);
    setBulkFileName(file.name);
    setBulkPreview([]);
    setBulkErrors([]);
    try {
      const result = await parseBulkInventoryFile(file);
      setBulkPreview(result.valid);
      setBulkErrors(result.errors);
    } catch {
      setBulkErrors(['No se pudo leer el archivo seleccionado. Verifica que sea .xlsx, .xls, .csv, .tsv o .json.']);
    } finally {
      setBulkParsing(false);
    }
  };

  const handleConfirmBulkImport = () => {
    if (!canEditInventory || bulkPreview.length === 0) return;
    const now = Date.now();
    const stampedPreview = bulkPreview.map((b) => ({ ...b, createdAt: b.createdAt ?? now }));
    setBooks((prev) => [...stampedPreview, ...prev]);
    const importedCount = stampedPreview.length;
    const sourceFile = bulkFileName || 'archivo';
    onLogAudit?.({
      area: 'Inventario',
      action: 'Carga masiva',
      target: sourceFile,
      previousValue: '—',
      newValue: `${importedCount} obra(s) importada(s) al inventario`,
    });
    setBulkOpen(false);
    resetBulkState();
    setCategory('Todos');
    showToast(
      `Se importaron ${importedCount} obra(s) al inventario desde el archivo de carga masiva (vista previa local).`
    );
  };

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = books.filter((b) => {
      const isHidden = Boolean(b.hidden);
      if (category === 'Ocultos') {
        if (!isHidden) return false;
      } else {
        if (isHidden) return false;
        if (category === 'Stock crítico') {
          if (b.stock > b.minStock) return false;
        } else if (category === 'Stock bajo') {
          if (!(b.stock > 0 && b.stock <= b.minStock)) return false;
        } else if (category === 'Agotado') {
          if (b.stock > 0) return false;
        } else if (category !== 'Todos' && b.category !== category) {
          return false;
        }
      }
      const matchQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.publisher.toLowerCase().includes(q) ||
        (b.workType ?? 'Novela').toLowerCase().includes(q) ||
        (b.storeLocation ?? '').toLowerCase().includes(q) ||
        (b.genre ?? '').toLowerCase().includes(q) ||
        (b.saga ?? '').toLowerCase().includes(q) ||
        (b.seriesName ?? '').toLowerCase().includes(q) ||
        (b.demography ?? '').toLowerCase().includes(q) ||
        (b.comicUniverse ?? '').toLowerCase().includes(q) ||
        (b.mainCharacter ?? '').toLowerCase().includes(q) ||
        (b.comicSeries ?? '').toLowerCase().includes(q) ||
        (b.storyArc ?? '').toLowerCase().includes(q) ||
        (b.writer ?? '').toLowerCase().includes(q) ||
        (b.artist ?? '').toLowerCase().includes(q);
      return matchQuery;
    });

    // Strict numeric ordering for Mangas sharing seriesName, Cómics sharing comicSeries, and Novelas sharing saga
    return matched
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => {
        const A = a.item;
        const B = b.item;
        if (
          A.workType === 'Manga' &&
          B.workType === 'Manga' &&
          A.seriesName &&
          B.seriesName &&
          A.seriesName.toLowerCase() === B.seriesName.toLowerCase()
        ) {
          const diff =
            (A.volumeNumber ?? Number.MAX_SAFE_INTEGER) -
            (B.volumeNumber ?? Number.MAX_SAFE_INTEGER);
          if (diff !== 0) return diff;
        }
        if (
          A.workType === 'Cómic' &&
          B.workType === 'Cómic' &&
          A.comicSeries &&
          B.comicSeries &&
          A.comicSeries.toLowerCase() === B.comicSeries.toLowerCase()
        ) {
          const diff =
            (A.issueNumber ?? Number.MAX_SAFE_INTEGER) -
            (B.issueNumber ?? Number.MAX_SAFE_INTEGER);
          if (diff !== 0) return diff;
        }
        if (
          (A.workType ?? 'Novela') === 'Novela' &&
          (B.workType ?? 'Novela') === 'Novela' &&
          A.saga &&
          B.saga &&
          A.saga.toLowerCase() === B.saga.toLowerCase()
        ) {
          const diff =
            (A.sagaNumber ?? Number.MAX_SAFE_INTEGER) -
            (B.sagaNumber ?? Number.MAX_SAFE_INTEGER);
          if (diff !== 0) return diff;
        }
        return a.idx - b.idx;
      })
      .map(({ item }) => item);
  }, [books, search, category]);

  const bookColumns: ColumnDef<Book>[] = [
    {
      key: 'cover',
      header: 'Título',
      render: (row) => {
        const subLabel = formatWorkSubLabel(row);
        return (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedBook(row);
              }}
              aria-label={`Ver detalles de ${row.title}`}
              className="shrink-0 block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] cursor-pointer"
            >
              <BookCover
                title={row.title}
                author={row.author}
                coverUrl={row.coverUrl}
                spineColor={row.spineColor}
                size="sm"
              />
            </button>
            <div className="min-w-0">
              <span className="block truncate font-semibold text-slate-900">{row.title}</span>
              {subLabel && (
                <span className="block truncate text-[11px] text-slate-500">{subLabel}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'author',
      header: 'Autor',
      render: (row) => <span className="text-sm text-slate-700">{row.author}</span>,
    },
    ...(canViewCosts
      ? [
          {
            key: 'cost',
            header: 'Compra',
            align: 'right' as const,
            render: (row: Book) => (
              <span className="font-mono text-sm font-medium text-slate-700">
                {formatCurrency(row.cost)}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'price',
      header: 'Venta',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-sm font-semibold text-slate-900">{formatCurrency(row.price)}</span>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-sm font-semibold text-slate-900">{row.stock} u.</span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (row) => <StatusText label={row.status} tone={getStatusTone(row.status)} />,
    },
  ];

  const activeBooks = books.filter((b) => !b.hidden);
  const hiddenCount = books.length - activeBooks.length;
  const totalUnits = activeBooks.reduce((sum, b) => sum + b.stock, 0);
  const lowCount = activeBooks.filter((b) => b.stock > 0 && b.stock <= b.minStock).length;
  const outCount = activeBooks.filter((b) => b.stock <= 0).length;

  return (
    <div className="space-y-6">
      <PageHeader
        meta="PercyBooks"
        title="Inventario"
        description={
          canEditInventory
            ? 'Haz clic en la portada de cada libro para ver su ficha completa, editar, ocultar o eliminar.'
            : 'Consulta el catálogo, precios de venta y stock disponible. Solo lectura para el perfil Ventas.'
        }
        actions={
          canEditInventory ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  resetBulkState();
                  setBulkOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                <span>Carga masiva</span>
              </button>
              <button
                type="button"
                onClick={openCreateDrawer}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nuevo libro</span>
              </button>
            </div>
          ) : undefined
        }
      />

      {feedback && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-medium text-[#1E40AF]">
          {feedback}
        </div>
      )}

      {/* Unified KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Obras en inventario"
          value={String(activeBooks.length)}
          context={hiddenCount > 0 ? `${hiddenCount} oculto(s) en catálogo` : 'Catálogo activo (demo)'}
          onClick={() => setCategory('Todos')}
        />
        <StatCard
          label="Ejemplares totales"
          value={String(totalUnits)}
          context="Disponibles en inventario"
          onClick={() => setCategory('Todos')}
        />
        <StatCard
          label="Stock bajo"
          value={String(lowCount)}
          context="Clic para filtrar por reponer"
          onClick={() => setCategory('Stock bajo')}
        />
        <StatCard
          label="Agotados"
          value={String(outCount)}
          context="Clic para ver sin stock"
          onClick={() => setCategory('Agotado')}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar por título, ISBN/SKU, autor, serie, personaje o ubicación..."
        tabs={[
          { value: 'Todos', label: 'Todos' },
          {
            value: 'Stock crítico',
            label: `Stock bajo o agotado (${lowCount + outCount})`,
          },
          { value: 'Stock bajo', label: `Stock bajo (${lowCount})` },
          { value: 'Agotado', label: `Agotados (${outCount})` },
          { value: 'Ocultos', label: hiddenCount > 0 ? `Ocultos (${hiddenCount})` : 'Ocultos' },
        ]}
        activeTab={category}
        onTabChange={setCategory}
        rightSlot={
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Vista en portadas"
              title="Vista en portadas"
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Vista en tabla"
              title="Vista en tabla"
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filteredBooks.map((book) => (
            <article
              key={book.id}
              onClick={() => setSelectedBook(book)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedBook(book);
                }
              }}
              className="flex cursor-pointer flex-col rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF]"
            >
              <div className="mx-auto w-full max-w-[168px]">
                <BookCover
                  title={book.title}
                  author={book.author}
                  coverUrl={book.coverUrl}
                  spineColor={book.spineColor}
                  size="lg"
                />
              </div>

              <h3 className="mt-3 line-clamp-2 text-sm font-semibold text-slate-900">
                {book.title}
              </h3>
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                {book.author}
              </p>
              {(() => {
                const subLabel = formatWorkSubLabel(book);
                return subLabel ? (
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-[#1E40AF]">{subLabel}</p>
                ) : null;
              })()}

              <div className="mt-auto grid grid-cols-2 gap-x-2 gap-y-2 border-t border-slate-100 pt-2.5">
                {canViewCosts && (
                  <div>
                    <p className="text-[11px] text-slate-500">Compra</p>
                    <p className="mt-0.5 text-sm font-medium text-slate-700 tabular-nums">
                      {formatCurrency(book.cost)}
                    </p>
                  </div>
                )}
                <div className={canViewCosts ? 'text-right' : 'col-span-2'}>
                  <p className="text-[11px] text-slate-500">Venta</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(book.price)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Stock</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {book.stock} u.
                  </p>
                </div>
                <div className="flex flex-col items-end justify-end">
                  <p className="text-[11px] text-slate-500">Estado</p>
                  <div className="mt-0.5">
                    <StatusText label={book.status} tone={getStatusTone(book.status)} />
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <DataTable
          columns={bookColumns}
          rows={filteredBooks}
          onRowClick={(row) => setSelectedBook(row)}
          footerSummary={`Mostrando ${filteredBooks.length} de ${books.length} títulos. Haz clic en la imagen de cada libro para ver su ficha completa.`}
        />
      )}

      {/* Book Detail Modal (opens strictly on click) */}
      {selectedBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedBook(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalles de ${selectedBook.title}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Ficha de {selectedBook.workType ?? 'Novela'} · Datos de demostración
                </p>
                <h2 className="mt-0.5 truncate text-lg font-semibold text-slate-900">
                  {selectedBook.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                aria-label="Cerrar detalles del libro"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-12">
              <div className="flex flex-col items-center sm:col-span-4">
                <BookCover
                  title={selectedBook.title}
                  author={selectedBook.author}
                  coverUrl={selectedBook.coverUrl}
                  spineColor={selectedBook.spineColor}
                  size="xl"
                  hoverLabel={canModifyBook(selectedBook) ? 'Cambiar portada' : undefined}
                  onEdit={canModifyBook(selectedBook) ? () => openEditDrawer(selectedBook) : undefined}
                />
                {canModifyBook(selectedBook) && (
                  <p className="mt-2.5 text-center text-[11px] text-slate-500">
                    Coloca el cursor sobre la portada para cambiarla
                  </p>
                )}
              </div>

              <div className="flex flex-col justify-between space-y-5 sm:col-span-8">
                {/* Base Info */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-3.5">
                  <div>
                    <p className="text-xs text-slate-500">Categoría principal</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {selectedBook.workType ?? 'Novela'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Encuadernación / Formato</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {selectedBook.format}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Ubicación en tienda</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {selectedBook.storeLocation || 'Por asignar'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Editorial</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {selectedBook.publisher}
                    </p>
                  </div>
                  {canViewCosts && (
                    <div>
                      <p className="text-xs text-slate-500">Precio de compra</p>
                      <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(selectedBook.cost)}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-slate-500">Precio de venta</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(selectedBook.price)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Año de publicación</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {selectedBook.publishedYear || 'No registrado'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Vendidos este mes</p>
                    <p className="mt-0.5 font-mono text-lg font-semibold text-[#1E40AF] tabular-nums">
                      {selectedBook.soldThisMonth} u.
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-xs text-slate-500">Información de stock</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {selectedBook.stock} u.
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <StatusText
                        label={selectedBook.status}
                        tone={getStatusTone(selectedBook.status)}
                      />
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500">
                        Stock mínimo: {selectedBook.minStock} u.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Format-specific Details */}
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  {selectedBook.workType === 'Manga' ? (
                    <>
                      <div>
                        <p className="text-[11px] text-slate-500">Serie / Obra</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.seriesName || 'No especificado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Volumen / Tomo</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {selectedBook.volumeNumber !== undefined
                            ? `Tomo ${selectedBook.volumeNumber}`
                            : 'No especificado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Mangaka (Autor)</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.author}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Demografía</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.demography || 'No especificada'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Tipo de edición</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.mangaEditionType || 'Tankobon'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Estado de la serie</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.seriesStatus || 'No especificado'}
                        </p>
                      </div>
                    </>
                  ) : selectedBook.workType === 'Cómic' ? (
                    <>
                      <div>
                        <p className="text-[11px] text-slate-500">Universo / Sello</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.comicUniverse || 'No especificado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Personaje / Grupo</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.mainCharacter || 'No especificado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Serie / Cabecera</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.comicSeries || 'No especificada'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Volumen y entrega</p>
                        <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {[
                            selectedBook.comicVolume,
                            selectedBook.issueNumber !== undefined
                              ? `#${selectedBook.issueNumber}`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'No especificado'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Guionista</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.writer || selectedBook.author}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Dibujante</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.artist || 'No especificado'}
                        </p>
                      </div>
                      {selectedBook.storyArc && (
                        <div>
                          <p className="text-[11px] text-slate-500">Arco argumental / Evento</p>
                          <p className="mt-0.5 text-xs font-semibold text-slate-900">
                            {selectedBook.storyArc}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-[11px] text-slate-500">Portada variante</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.variantCover
                            ? `Sí${selectedBook.variantCode ? ` (${selectedBook.variantCode})` : ''}`
                            : 'No'}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <p className="text-[11px] text-slate-500">Autor(es)</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.author}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Género literario</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.genre || selectedBook.category}
                        </p>
                      </div>
                      {(selectedBook.saga || selectedBook.sagaNumber !== undefined) && (
                        <div>
                          <p className="text-[11px] text-slate-500">Saga / Trilogía</p>
                          <p className="mt-0.5 text-xs font-semibold text-slate-900">
                            {selectedBook.saga || '—'}
                            {selectedBook.sagaNumber !== undefined
                              ? ` · #${selectedBook.sagaNumber}${selectedBook.sagaNumber === 0 ? ' (Precuela)' : ''}`
                              : ''}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-[11px] text-slate-500">Edición / Reimpresión</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-900">
                          {selectedBook.edition || 'Estándar'}
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {selectedBook.description && (
                  <p className="line-clamp-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
                    {selectedBook.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="font-mono">SKU / ISBN {selectedBook.isbn}</span>
                  <span>
                    {selectedBook.category}
                    {selectedBook.hidden ? ' · Oculto del catálogo activo' : ''}
                  </span>
                </div>

                {confirmDelete && canModifyBook(selectedBook) ? (
                  <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50/80 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-medium text-red-800">
                      ¿Eliminar «{selectedBook.title}» definitivamente del catálogo?
                    </p>
                    <div className="flex shrink-0 items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBook(selectedBook)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        Sí, eliminar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {canEditInventory && (
                        <>
                          <button
                            type="button"
                            disabled={!canModifyBook(selectedBook)}
                            title={
                              !canModifyBook(selectedBook)
                                ? 'Plazo de 10 min vencido · Solo Administración o Gerencia'
                                : undefined
                            }
                            onClick={() => handleToggleHideBook(selectedBook)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {selectedBook.hidden ? (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{selectedBook.hidden ? 'Mostrar libro' : 'Ocultar libro'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!canModifyBook(selectedBook)}
                            title={
                              !canModifyBook(selectedBook)
                                ? 'Plazo de 10 min vencido · Solo Administración o Gerencia'
                                : undefined
                            }
                            onClick={() => setConfirmDelete(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Eliminar libro</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadBookInfoJson({
                            title: selectedBook.title,
                            author: selectedBook.author,
                            publishedYear: selectedBook.publishedYear,
                            genre: selectedBook.genre,
                            category: selectedBook.category,
                            publisher: selectedBook.publisher,
                            isbn: selectedBook.isbn,
                            description: selectedBook.description,
                            coverUrl: selectedBook.coverUrl,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ficha</span>
                      </button>
                      {canEditInventory && (
                        <button
                          type="button"
                          disabled={!canModifyBook(selectedBook)}
                          title={
                            !canModifyBook(selectedBook)
                              ? 'Plazo de 10 min vencido · Solo Administración o Gerencia'
                              : undefined
                          }
                          onClick={() => openEditDrawer(selectedBook)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Book SlideOverForm */}
      <SlideOverForm
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingBookId(null);
          resetOnlineStates();
        }}
        title={editingBookId ? 'Editar obra y stock' : 'Registrar nueva obra'}
        subtitle="Estructura adaptada para Novelas, Mangas y Cómics."
      >
        <form onSubmit={handleSaveBook} className="space-y-5">
          {/* Categoría principal */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-800">
              Categoría principal *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {WORK_TYPES.map((type) => {
                const active = form.workType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        workType: type,
                        category:
                          type !== 'Novela'
                            ? 'Manga y Cómics'
                            : prev.category === 'Manga y Cómics'
                              ? 'Literatura'
                              : prev.category,
                        format: type === 'Cómic' ? 'Grapa' : prev.format === 'Grapa' ? 'Tapa blanda' : prev.format,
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
          </div>

          {/* 1. Datos Base */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              1. Datos base (comunes a los 3 formatos)
            </p>

          {/* Online Metadata Lookup Bar */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/75 p-3.5">
            <label className="block text-xs font-medium text-slate-800">
              Título comercial * (o busca su ficha automática)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                required
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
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
              Rellena automáticamente autor, año, género, editorial, ISBN y portada desde páginas de libros.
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
                      onClick={handleDownloadFormJson}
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
                    {metaCandidates.slice(0, 4).map((cand, idx) => {
                      const active = selectedMeta === cand;
                      return (
                        <button
                          key={`${cand.source}-${cand.title}-${idx}`}
                          type="button"
                          onClick={() => applyMetadataCandidate(cand)}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-[#1E40AF] text-white'
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {cand.publishedYear || `#${idx + 1}`} · {cand.author ? cand.author.split(',')[0] : cand.source}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cover preview + uploader + online search */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-start gap-4">
              <BookCover
                title={form.title || 'Sin título'}
                author={form.author || 'Autor'}
                coverUrl={form.coverUrl || undefined}
                spineColor={form.spineColor}
                size="md"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs font-medium text-slate-800">Portada del libro</p>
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
                  {form.coverUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, coverUrl: '' }));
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
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-slate-600">
                  Otras portadas encontradas:
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {coverCandidates.map((cand) => {
                    const isSelected = form.coverUrl === cand.coverUrl;
                    return (
                      <button
                        key={cand.coverUrl}
                        type="button"
                        onClick={() => {
                          setSelectedCandidate(cand);
                          setForm((prev) => ({ ...prev, coverUrl: cand.coverUrl }));
                        }}
                        title={`${cand.title} (${cand.source})`}
                        className={`h-16 w-12 shrink-0 overflow-hidden rounded-md border-2 transition-colors ${
                          isSelected ? 'border-[#1E40AF]' : 'border-transparent hover:border-slate-300'
                        }`}
                      >
                        <img
                          src={cand.coverUrl}
                          alt={cand.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                SKU / Código de barras (ISBN / EAN / UPC) *
              </label>
              <input
                required
                type="text"
                value={form.isbn}
                onChange={(e) => setForm((prev) => ({ ...prev, isbn: e.target.value }))}
                placeholder={form.workType === 'Cómic' ? 'UPC + ext. 5 dígitos' : '978-84-...'}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Editorial</label>
              <input
                type="text"
                value={form.publisher}
                onChange={(e) => setForm((prev) => ({ ...prev, publisher: e.target.value }))}
                placeholder="Ej. Panini, Ivrea, Norma, Planeta"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Ubicación en tienda
              </label>
              <input
                type="text"
                value={form.storeLocation}
                onChange={(e) => setForm((prev) => ({ ...prev, storeLocation: e.target.value }))}
                placeholder="Ej. Pasillo B - Estante 3"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/15"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Formato / Encuadernación
              </label>
              <select
                value={form.format}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, format: e.target.value as BookBindingFormat }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
              >
                {BINDING_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Sección del catálogo
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value as Book['category'] }))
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
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Año de publicación
              </label>
              <input
                type="text"
                value={form.publishedYear}
                onChange={(e) => setForm((prev) => ({ ...prev, publishedYear: e.target.value }))}
                placeholder="Ej. 2024"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Costo / Compra (S/)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.cost}
                onChange={(e) => setForm((prev) => ({ ...prev, cost: e.target.value }))}
                onBlur={() =>
                  setForm((prev) => ({
                    ...prev,
                    cost: Math.max(0, Number(prev.cost) || 0).toFixed(2),
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Precio de venta (S/)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.price}
                onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                onBlur={() =>
                  setForm((prev) => ({
                    ...prev,
                    price: Math.max(0, Number(prev.price) || 0).toFixed(2),
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Stock actual</label>
              <input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => setForm((prev) => ({ ...prev, stock: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Stock mínimo</label>
              <input
                type="number"
                min="0"
                value={form.minStock}
                onChange={(e) => setForm((prev) => ({ ...prev, minStock: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Vendidos mes</label>
              <input
                type="number"
                min="0"
                value={form.soldThisMonth}
                onChange={(e) => setForm((prev) => ({ ...prev, soldThisMonth: e.target.value }))}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>
          </div>

          {/* 2. Datos específicos por formato */}
          <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/40 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E40AF]">
              {form.workType === 'Manga'
                ? '2. Datos específicos de Manga'
                : form.workType === 'Cómic'
                  ? '2. Datos específicos de Cómic'
                  : '2. Datos específicos de Novela'}
            </p>

            {form.workType === 'Novela' && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Autor(es)</label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                    placeholder="Nombre del escritor"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Género literario
                  </label>
                  <input
                    type="text"
                    value={form.genre}
                    onChange={(e) => setForm((prev) => ({ ...prev, genre: e.target.value }))}
                    placeholder="Fantasía, Thriller, Clásicos..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Saga / Trilogía (opcional)
                  </label>
                  <input
                    type="text"
                    value={form.saga}
                    onChange={(e) => setForm((prev) => ({ ...prev, saga: e.target.value }))}
                    placeholder="Ej. El Señor de los Anillos"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Número en la saga (0 = precuela)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.sagaNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, sagaNumber: e.target.value }))}
                    placeholder="Ej. 1, 2, 3 o 0"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Número de edición / Reimpresión
                  </label>
                  <input
                    type="text"
                    value={form.edition}
                    onChange={(e) => setForm((prev) => ({ ...prev, edition: e.target.value }))}
                    placeholder="Ej. 1.ª edición, Edición conmemorativa"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {form.workType === 'Manga' && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Nombre de la Serie (Obra)
                  </label>
                  <input
                    type="text"
                    value={form.seriesName}
                    onChange={(e) => setForm((prev) => ({ ...prev, seriesName: e.target.value }))}
                    placeholder="Ej. One Piece, Chainsaw Man"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Número de Volumen / Tomo (numérico)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.volumeNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, volumeNumber: e.target.value }))}
                    placeholder="Ej. 1, 2, 10"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Demografía</label>
                  <select
                    value={form.demography}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        demography: e.target.value as MangaDemography | '',
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    {MANGA_DEMOGRAPHIES.map((demo) => (
                      <option key={demo} value={demo}>
                        {demo}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Mangaka (Autor)
                  </label>
                  <input
                    type="text"
                    value={form.author}
                    onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                    placeholder="Ej. Eiichiro Oda"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tipo de edición
                  </label>
                  <select
                    value={form.mangaEditionType}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        mangaEditionType: e.target.value as MangaEditionType | '',
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    {MANGA_EDITION_TYPES.map((ed) => (
                      <option key={ed} value={ed}>
                        {ed}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Estado de la serie
                  </label>
                  <select
                    value={form.seriesStatus}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        seriesStatus: e.target.value as MangaSeriesStatus | '',
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    {MANGA_SERIES_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {form.workType === 'Cómic' && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Universo / Sello
                  </label>
                  <select
                    value={form.comicUniverse}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        comicUniverse: e.target.value as ComicUniverse | '',
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  >
                    <option value="">Seleccionar...</option>
                    {COMIC_UNIVERSES.map((univ) => (
                      <option key={univ} value={univ}>
                        {univ}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Personaje o Grupo principal
                  </label>
                  <input
                    type="text"
                    value={form.mainCharacter}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, mainCharacter: e.target.value }))
                    }
                    placeholder="Ej. Batman, Spider-Man, X-Men"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Serie / Cabecera
                  </label>
                  <input
                    type="text"
                    value={form.comicSeries}
                    onChange={(e) => setForm((prev) => ({ ...prev, comicSeries: e.target.value }))}
                    placeholder="Ej. Detective Comics"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Volumen (Vol.)
                  </label>
                  <input
                    type="text"
                    value={form.comicVolume}
                    onChange={(e) => setForm((prev) => ({ ...prev, comicVolume: e.target.value }))}
                    placeholder="Ej. Vol. 3 (2016)"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Número de entrega / Tomo (numérico)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.issueNumber}
                    onChange={(e) => setForm((prev) => ({ ...prev, issueNumber: e.target.value }))}
                    placeholder="Ej. 1, 14"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Arco argumental / Evento
                  </label>
                  <input
                    type="text"
                    value={form.storyArc}
                    onChange={(e) => setForm((prev) => ({ ...prev, storyArc: e.target.value }))}
                    placeholder="Ej. Civil War, El Tribunal de los Búhos"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Guionista</label>
                  <input
                    type="text"
                    value={form.writer}
                    onChange={(e) => setForm((prev) => ({ ...prev, writer: e.target.value }))}
                    placeholder="Ej. Alan Moore, Scott Snyder"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Dibujante</label>
                  <input
                    type="text"
                    value={form.artist}
                    onChange={(e) => setForm((prev) => ({ ...prev, artist: e.target.value }))}
                    placeholder="Ej. Greg Capullo, Jim Lee"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={form.variantCover}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, variantCover: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#1E40AF] focus:ring-[#1E40AF]"
                    />
                    <span>Portada Variante (Variant Cover)</span>
                  </label>
                  {form.variantCover && (
                    <input
                      type="text"
                      value={form.variantCode}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, variantCode: e.target.value }))
                      }
                      placeholder="Código de variante (ej. VAR-B)"
                      className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                    />
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleDownloadFormJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Descargar ficha JSON</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setEditingBookId(null);
                  resetOnlineStates();
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
              >
                {editingBookId ? 'Guardar cambios' : 'Agregar libro'}
              </button>
            </div>
          </div>
        </form>
      </SlideOverForm>

      {/* Bulk Upload SlideOverForm */}
      <SlideOverForm
        open={bulkOpen}
        onClose={() => {
          setBulkOpen(false);
          resetBulkState();
        }}
        title="Carga masiva de libros"
        subtitle="Importa varios títulos a la vez desde un archivo Excel (.xlsx), CSV, TSV o JSON."
      >
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/75 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-900">¿Primera carga masiva?</p>
              <p className="text-[11px] text-slate-500">
                Descarga la plantilla Excel con columnas ordenadas, formatos numéricos y guía de uso.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadBulkTemplateExcel}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#1E40AF]" aria-hidden="true" />
              <span>Plantilla Excel</span>
            </button>
          </div>

          <div>
            <input
              ref={bulkInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/json"
              onChange={(e) => handleBulkFileSelected(e.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => bulkInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-6 py-8 text-center transition-colors hover:border-[#1E40AF] hover:bg-blue-50/25 cursor-pointer"
            >
              {bulkParsing ? (
                <Loader2 className="h-6 w-6 animate-spin text-[#1E40AF]" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-7 w-7 text-slate-400" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {bulkFileName || 'Seleccionar archivo de carga masiva'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Soporta archivos .XLSX, .XLS, .CSV, .TSV o .JSON
                </p>
              </div>
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            Columnas reconocidas: <strong className="text-slate-700">titulo</strong> (obligatoria),{' '}
            autor, isbn, tipo_obra (Novela/Manga/Cómic), ubicacion, editorial, formato, categoria,
            precio_compra, precio_venta, stock, stock_minimo, saga, numero_saga, edicion, serie,
            tomo, universo, personaje, cabecera, entrega, arco, guionista, dibujante, portada_variante.
          </p>

          {bulkErrors.length > 0 && (
            <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Observaciones ({bulkErrors.length})</span>
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-[11px]">
                {bulkErrors.slice(0, 6).map((err, i) => (
                  <li key={`${err}-${i}`}>{err}</li>
                ))}
                {bulkErrors.length > 6 && (
                  <li>...y {bulkErrors.length - 6} observación(es) adicional(es).</li>
                )}
              </ul>
            </div>
          )}

          {bulkPreview.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">
                  Vista previa ({bulkPreview.length} obra(s) lista(s))
                </h3>
                <button
                  type="button"
                  onClick={resetBulkState}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Limpiar
                </button>
              </div>
              <div className="erp-scroll max-h-56 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[400px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-3 py-2 font-semibold text-slate-600">Título</th>
                      <th className="px-3 py-2 font-semibold text-slate-600">Autor</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-600">Compra</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-600">Venta</th>
                      <th className="px-3 py-2 text-right font-semibold text-slate-600">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bulkPreview.slice(0, 20).map((item) => (
                      <tr key={item.id}>
                        <td className="max-w-[140px] truncate px-3 py-2 font-medium text-slate-900">
                          {item.title}
                        </td>
                        <td className="max-w-[110px] truncate px-3 py-2 text-slate-600">
                          {item.author}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {formatCurrency(item.cost)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums text-slate-900">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                          {item.stock}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setBulkOpen(false);
                resetBulkState();
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={bulkPreview.length === 0}
              onClick={handleConfirmBulkImport}
              className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              {bulkPreview.length > 0
                ? `Importar ${bulkPreview.length} obra(s)`
                : 'Importar archivo'}
            </button>
          </div>
        </div>
      </SlideOverForm>
    </div>
  );
}
