/**
 * Contrato de configuración para la futura integración con Supabase.
 * En esta primera etapa no se realiza ninguna conexión externa ni se almacenan credenciales.
 */

export interface SupabaseConfigContract {
  url: string | undefined;
  anonKey: string | undefined;
  schema: string;
}

export function getSupabaseConfig(): SupabaseConfigContract {
  return {
    url: import.meta.env.VITE_SUPABASE_URL as string | undefined,
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
    schema: 'public',
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

export const SUPABASE_PLANNED_TABLES = [
  { name: 'books', module: 'Inventario', rls: 'Lectura interna · Edición admin/gerencia' },
  { name: 'stock_movements', module: 'Inventario (kardex)', rls: 'Lectura general · Registro autorizado' },
  { name: 'purchase_orders', module: 'Compras', rls: 'Solo admin/gerencia' },
  { name: 'sales_orders', module: 'Ventas', rls: 'Asignado por rol y ejecutivo' },
  { name: 'customers', module: 'Clientes', rls: 'Lectura comercial · Edición por cartera' },
  { name: 'finance_movements', module: 'Finanzas', rls: 'Solo admin/gerencia' },
  { name: 'receivables', module: 'Cuentas por cobrar', rls: 'Lectura cobranza · Edición admin' },
  { name: 'invoices', module: 'Comprobantes', rls: 'Auditado sin borrado físico' },
  { name: 'shipments', module: 'Logística', rls: 'Seguimiento por pedido' },
  { name: 'profiles', module: 'Usuarios y roles', rls: 'Basado en auth.uid() y rol' },
] as const;
