import { useId } from 'react';

export interface PercyBooksLogoProps {
  className?: string;
}

/**
 * Logotipo vectorial SVG de PercyBooks fiel a la identidad visual enviada:
 * fondo azul marino redondeado, "percy" en blanco con transición limpia al
 * azul bígaro de "books" sobre el eje horizontal de la letra b.
 */
export function PercyBooksLogo({ className = 'h-9 w-auto' }: PercyBooksLogoProps) {
  const clipId = useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 156"
      role="img"
      aria-label="PercyBooks"
      className={className}
      shapeRendering="geometricPrecision"
      textRendering="geometricPrecision"
    >
      <defs>
        {/* Recorte horizontal limpio: mantiene "percy" en blanco arriba y la cola de la "y" completa */}
        <clipPath id={clipId}>
          <rect x="0" y="0" width="240" height="71" />
          <rect x="132" y="68" width="108" height="44" />
        </clipPath>
      </defs>

      {/* Fondo redondeado azul marino */}
      <rect x="0" y="0" width="240" height="156" rx="28" fill="#0B1531" />

      {/* Palabra inferior "books" */}
      <text
        x="26"
        y="123"
        fill="#849DD8"
        fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        fontSize="66"
        fontWeight="800"
        letterSpacing="-0.045em"
      >
        books
      </text>

      {/* Base del asta de la "p" alineada en azul bígaro */}
      <text
        x="26"
        y="71"
        fill="#849DD8"
        fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        fontSize="66"
        fontWeight="800"
        letterSpacing="-0.045em"
      >
        percy
      </text>

      {/* Capa superior blanca de "percy" */}
      <text
        x="26"
        y="71"
        fill="#FFFFFF"
        clipPath={`url(#${clipId})`}
        fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        fontSize="66"
        fontWeight="800"
        letterSpacing="-0.045em"
      >
        percy
      </text>
    </svg>
  );
}
