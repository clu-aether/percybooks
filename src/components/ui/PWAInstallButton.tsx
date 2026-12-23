import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'panel';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <p className="text-xs font-medium text-emerald-700">
          La aplicación ya está instalada en modo independiente.
        </p>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'sidebar'
            ? 'flex w-full items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400'
            : 'inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] whitespace-nowrap'
        }
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Instalar aplicación</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={
          variant === 'sidebar'
            ? 'flex w-full items-center gap-2.5 rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400'
            : 'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] whitespace-nowrap'
        }
      >
        <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Instalar PWA</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cómo instalar PercyBooks"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Instalar PercyBooks en tu dispositivo</h3>
                <p className="mt-1 text-xs text-slate-500">Acceso rápido como aplicación web progresiva (PWA)</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm text-slate-700">
              {isIOS ? (
                <ol className="list-decimal space-y-2 pl-5">
                  <li>Abre PercyBooks desde Safari.</li>
                  <li>Pulsa el botón <strong>Compartir</strong> en la barra inferior.</li>
                  <li>Selecciona <strong>Agregar a pantalla de inicio</strong>.</li>
                </ol>
              ) : (
                <ol className="list-decimal space-y-2 pl-5">
                  <li>En Chrome, Edge o Brave, abre el menú del navegador o el icono de instalación en la barra de direcciones.</li>
                  <li>Selecciona <strong>Instalar PercyBooks ERP</strong>.</li>
                  <li>El sistema se abrirá en ventana independiente con caché de recursos estáticos.</li>
                </ol>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
