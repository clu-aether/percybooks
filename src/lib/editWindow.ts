import type { UserRole } from '../types/erp';

export const EDIT_WINDOW_MS = 10 * 60 * 1000;

export const EDIT_WINDOW_EXPIRED_MESSAGE =
  'Pasaron los 10 minutos permitidos para editar o eliminar. Solo Administración o Gerencia pueden modificar este registro.';

export function hasUnlimitedEditWindow(role: UserRole): boolean {
  return role === 'admin' || role === 'gerencia';
}

export function isWithinEditWindow(createdAt?: number, nowMs = Date.now()): boolean {
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) {
    return false;
  }
  return nowMs - createdAt <= EDIT_WINDOW_MS;
}

export function canModifyRecord(
  role: UserRole,
  createdAt?: number,
  nowMs = Date.now()
): boolean {
  if (hasUnlimitedEditWindow(role)) return true;
  return isWithinEditWindow(createdAt, nowMs);
}

export function getRemainingEditMinutes(createdAt?: number, nowMs = Date.now()): number {
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) {
    return 0;
  }
  const remainingMs = EDIT_WINDOW_MS - (nowMs - createdAt);
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / 60000));
}
