import { useEffect, useState } from 'react';
import { BookOpen, Pencil } from 'lucide-react';

export interface BookCoverProps {
  title: string;
  author: string;
  coverUrl?: string;
  spineColor: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hoverLabel?: string;
  onEdit?: () => void;
}

export function BookCover({
  title,
  author,
  coverUrl,
  spineColor,
  size = 'sm',
  hoverLabel = 'Editar',
  onEdit,
}: BookCoverProps) {
  const [imgError, setImgError] = useState(false);

  // Reset error state whenever the coverUrl changes (e.g., after online search or file upload)
  useEffect(() => {
    setImgError(false);
  }, [coverUrl]);

  const dims =
    size === 'xl'
      ? 'aspect-[3/4] w-full max-w-[220px]'
      : size === 'lg'
        ? 'aspect-[3/4] w-full'
        : size === 'md'
          ? 'h-24 w-[72px]'
          : 'h-14 w-10';

  const media =
    coverUrl && !imgError ? (
      <img
        src={coverUrl}
        alt={`Portada de ${title}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover/cover:scale-[1.03]"
      />
    ) : (
      <div
        className="flex h-full w-full flex-col justify-between p-2 text-white"
        style={{ backgroundColor: spineColor }}
        aria-label={`Cubierta tipográfica de ${title}`}
      >
        {size === 'sm' ? (
          <div className="flex h-full w-full items-center justify-center">
            <BookOpen className="h-3.5 w-3.5 text-white/85" aria-hidden="true" />
          </div>
        ) : (
          <>
            <div className="line-clamp-3 text-xs font-semibold leading-tight text-white/95">
              {title}
            </div>
            <div className="truncate text-[10px] text-white/75">{author}</div>
          </>
        )}
      </div>
    );

  return (
    <div
      className={`${dims} group/cover relative shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100`}
    >
      {media}

      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          aria-label={`${hoverLabel}: ${title}`}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-900/65 text-white opacity-0 transition-opacity duration-150 group-hover/cover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white cursor-pointer"
        >
          <span
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-white font-medium text-slate-900 shadow-sm ${
              size === 'sm' ? 'h-7 w-7 p-0' : 'px-3 py-1.5 text-xs whitespace-nowrap'
            }`}
          >
            <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {size !== 'sm' && <span>{hoverLabel}</span>}
          </span>
        </button>
      )}
    </div>
  );
}
