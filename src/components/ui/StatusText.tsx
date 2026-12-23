export type StatusTone = 'positive' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_MAP: Record<StatusTone, string> = {
  positive: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
  info: 'text-[#1E40AF]',
  neutral: 'text-slate-600',
};

export interface StatusTextProps {
  label: string;
  tone?: StatusTone;
}

/**
 * Representación de estado en texto limpio sin cápsulas ni puntos decorativos.
 * Mantiene siempre etiqueta explícita para accesibilidad.
 */
export function StatusText({ label, tone = 'neutral' }: StatusTextProps) {
  return <span className={`text-xs font-medium whitespace-nowrap ${TONE_MAP[tone]}`}>{label}</span>;
}

export function getStatusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (
    s.includes('disponible') ||
    s.includes('recibida') ||
    s.includes('entregado') ||
    s.includes('activo') ||
    s.includes('aprobada') ||
    s.includes('conciliado') ||
    s.includes('emitido') ||
    s.includes('operativo') ||
    s.includes('facturado')
  ) {
    return 'positive';
  }
  if (
    s.includes('bajo') ||
    s.includes('pendiente') ||
    s.includes('preparación') ||
    s.includes('negociación') ||
    s.includes('parcial') ||
    s.includes('revisión') ||
    s.includes('mantenimiento') ||
    s.includes('homologación') ||
    s.includes('programado') ||
    s.includes('por vencer')
  ) {
    return 'warning';
  }
  if (s.includes('agotado') || s.includes('vencid') || s.includes('anulado')) {
    return 'danger';
  }
  if (s.includes('tránsito') || s.includes('ruta') || s.includes('enviada') || s.includes('transferencia')) {
    return 'info';
  }
  return 'neutral';
}
