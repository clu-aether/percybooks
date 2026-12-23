import type {
  Book,
  Customer,
  FinanceMovement,
  InvoiceRecord,
  PurchaseOrder,
  Quote,
  Receivable,
  SalesOrder,
  Shipment,
  StockMovement,
  Supplier,
  Warehouse,
} from '../../types/erp';

/**
 * Interfaces de repositorio desacopladas.
 * Permiten reemplazar la fuente de demostración actual por consultas de Supabase
 * sin modificar los componentes visuales de la interfaz.
 */
export interface ErpDataRepository {
  source: 'demo' | 'supabase';
  listBooks(): Promise<Book[]>;
  listStockMovements(): Promise<StockMovement[]>;
  listWarehouses(): Promise<Warehouse[]>;
  listPurchaseOrders(): Promise<PurchaseOrder[]>;
  listSalesOrders(): Promise<SalesOrder[]>;
  listCustomers(): Promise<Customer[]>;
  listSuppliers(): Promise<Supplier[]>;
  listQuotes(): Promise<Quote[]>;
  listFinanceMovements(): Promise<FinanceMovement[]>;
  listReceivables(): Promise<Receivable[]>;
  listInvoices(): Promise<InvoiceRecord[]>;
  listShipments(): Promise<Shipment[]>;
}
