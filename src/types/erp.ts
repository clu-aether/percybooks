export type ModuleId =
  | 'inicio'
  | 'dashboard'
  | 'catalogo'
  | 'compras'
  | 'ventas'
  | 'clientes'
  | 'finanzas'
  | 'cuentas-por-cobrar'
  | 'comprobantes'
  | 'logistica'
  | 'whatsapp'
  | 'ia'
  | 'reportes'
  | 'configuracion';

export type UserRole = 'admin' | 'gerencia' | 'ventas';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  description: string;
  userName: string;
  userTitle: string;
  avatarUrl: string;
  allowedModules: ModuleId[];
}

export interface NavItem {
  id: ModuleId;
  label: string;
  shortLabel: string;
  description: string;
  group: NavGroupId;
  futureIntegration?: boolean;
  allowedRoles: UserRole[];
}

export type NavGroupId =
  | 'general'
  | 'catalogo'
  | 'comercial'
  | 'finanzas'
  | 'canales'
  | 'sistema';

export interface NavGroup {
  id: NavGroupId;
  label: string;
}

export type WorkType = 'Novela' | 'Manga' | 'Cómic';

export type BookBindingFormat = 'Tapa blanda' | 'Tapa dura' | 'Grapa' | 'Bolsillo';

export type MangaDemography = 'Shonen' | 'Seinen' | 'Shojo' | 'Josei' | 'Kodomo';

export type MangaEditionType =
  | 'Tankobon'
  | 'Kanzenban'
  | 'Bunkoban'
  | 'Tomos dobles / 3 en 1';

export type MangaSeriesStatus = 'En publicación' | 'Finalizada';

export type ComicUniverse =
  | 'Marvel'
  | 'DC'
  | 'Image'
  | 'Cómic Europeo'
  | 'Independiente';

export interface Book {
  id: string;
  // 1. Datos Base (comunes a los 3 formatos)
  isbn: string; // SKU / Código de barras (ISBN / EAN / UPC + extensión 5 dígitos)
  title: string; // Título comercial
  author: string; // Autor / Mangaka / Guionista+Dibujante (campo unificado para tabla y búsqueda)
  publisher: string; // Editorial
  workType?: WorkType; // Categoría principal: Novela, Manga, Cómic
  category:
    | 'Literatura'
    | 'Negocios'
    | 'Historia'
    | 'Infantil y Juvenil'
    | 'Académico'
    | 'Arte y Diseño'
    | 'Manga y Cómics';
  format: BookBindingFormat; // Encuadernación
  storeLocation?: string; // Ubicación en tienda (ej. Pasillo B - Estante 3)
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  soldThisMonth: number;
  warehouse?: string;
  publishedYear?: string;
  genre?: string;
  description?: string;
  coverUrl?: string;
  spineColor: string;
  status: 'Disponible' | 'Stock bajo' | 'Agotado';
  hidden?: boolean;

  // 2. Datos específicos para Novelas
  saga?: string;
  sagaNumber?: number; // 0 si es precuela
  edition?: string; // Número de edición / Reimpresión

  // 3. Datos específicos para Mangas
  seriesName?: string; // Serie (obra padre)
  volumeNumber?: number; // Numérico para orden correcto (Tomo 2 antes de Tomo 10)
  demography?: MangaDemography;
  mangaEditionType?: MangaEditionType;
  seriesStatus?: MangaSeriesStatus;

  // 4. Datos específicos para Cómics
  comicUniverse?: ComicUniverse;
  mainCharacter?: string;
  comicSeries?: string; // Serie / Cabecera
  comicVolume?: string; // Ej. Vol. 1 (1940) vs Vol. 3 (2016)
  issueNumber?: number; // Número de entrega / Tomo (numérico)
  storyArc?: string; // Arco argumental / Evento
  writer?: string; // Guionista
  artist?: string; // Dibujante
  variantCover?: boolean; // Portada variante (Sí/No)
  variantCode?: string; // Código de variante opcional

  // Campos heredados opcionales de compatibilidad
  volume?: string;
  chapters?: string;
}

export interface StockMovement {
  id: string;
  date: string;
  bookTitle: string;
  isbn: string;
  warehouse: string;
  type: 'Entrada' | 'Salida' | 'Transferencia' | 'Ajuste';
  quantity: number;
  reference: string;
  responsible: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  manager: string;
  capacityUnits: number;
  occupiedUnits: number;
  skusCount: number;
  status: 'Operativo' | 'Mantenimiento';
}

export interface PurchaseOrder {
  id: string;
  code: string;
  supplier: string;
  bookId?: string;
  bookTitle?: string;
  unitCost?: number;
  date: string;
  expectedDate: string;
  itemsCount: number;
  total: number;
  status: 'Recibida' | 'En tránsito' | 'Aprobada' | 'Borrador';
  notes?: string;
}

export interface SalesOrder {
  id: string;
  code: string;
  customer: string;
  dni?: string;
  channel: 'Tienda física' | 'WhatsApp' | 'Web' | 'Referido';
  paymentMethod?: string;
  bookId?: string;
  bookTitle?: string;
  unitPrice?: number;
  date: string;
  itemsCount: number;
  total: number;
  status: 'Entregado' | 'En preparación' | 'Pendiente' | 'Facturado' | 'Anulada';
  notes?: string;
  seller?: string;
  saleDateIso?: string;
  cancellationReason?: string;
  cancelledAt?: string;
}

export interface CustomerPurchaseRecord {
  id: string;
  orderCode: string;
  date: string;
  itemsCount: number;
  total: number;
  status: 'Entregado' | 'En preparación' | 'Pendiente' | 'Facturado';
}

export interface Customer {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  segment: 'Cliente frecuente' | 'Nuevo cliente' | 'Coleccionista' | 'Estudiante';
  taxId: string;
  contact: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  creditLimit: number;
  balanceDue: number;
  status: 'Activo' | 'En revisión';
  purchaseHistory: CustomerPurchaseRecord[];
}

export interface Supplier {
  id: string;
  name: string;
  category: 'Editorial' | 'Distribuidor mayorista' | 'Imprenta' | 'Logística';
  taxId: string;
  contact: string;
  email: string;
  leadTimeDays: number;
  activeOrders: number;
  status: 'Activo' | 'Homologación';
}

export interface Quote {
  id: string;
  code: string;
  customer: string;
  date: string;
  validUntil: string;
  units: number;
  total: number;
  status: 'Aprobada' | 'Enviada' | 'En negociación' | 'Vencida';
}

export interface FinanceMovement {
  id: string;
  date: string;
  concept: string;
  category: 'Venta editorial' | 'Compra a editorial' | 'Flete y logística' | 'Nómina y operación' | 'Cobranza';
  account: string;
  type: 'Ingreso' | 'Egreso';
  amount: number;
  status: 'Conciliado' | 'Pendiente';
}

export interface Receivable {
  id: string;
  invoiceCode: string;
  customer: string;
  issueDate: string;
  dueDate: string;
  originalAmount: number;
  pendingAmount: number;
  daysOverdue: number;
  status: 'Por vencer' | 'Vencido' | 'Cobro parcial';
}

export interface InvoiceRecord {
  id: string;
  number: string;
  type: 'Factura' | 'Boleta' | 'Nota de crédito' | 'Guía de remisión';
  customer: string;
  taxId: string;
  issueDate: string;
  total: number;
  status: 'Emitido' | 'Pendiente de envío' | 'Anulado';
}

export interface Shipment {
  id: string;
  trackingCode: string;
  orderCode: string;
  customer: string;
  destination: string;
  carrier: string;
  packages: number;
  dispatchDate: string;
  eta: string;
  status: 'Entregado' | 'En ruta' | 'Despacho programado';
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  module: ModuleId;
  unread: boolean;
}

export interface RolePermissionRow {
  module: string;
  moduleId: ModuleId;
  admin: 'Total' | 'Lectura' | 'Sin acceso';
  gerencia: 'Total' | 'Lectura' | 'Sin acceso';
  ventas: 'Total' | 'Lectura' | 'Sin acceso';
}
