export interface BookCoverCandidate {
  title: string;
  author: string;
  source: 'Google Books' | 'Open Library';
  pageUrl: string;
  coverUrl: string;
}

export interface BookMetadataCandidate {
  title: string;
  author: string;
  publisher: string;
  publishedYear: string;
  genre: string;
  isbn: string;
  description: string;
  coverUrl: string;
  source: 'Google Books' | 'Open Library';
  pageUrl: string;
}

interface GoogleBooksItem {
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    categories?: string[];
    description?: string;
    industryIdentifiers?: { type?: string; identifier?: string }[];
    infoLink?: string;
    canonicalVolumeLink?: string;
    imageLinks?: {
      extraLarge?: string;
      large?: string;
      medium?: string;
      small?: string;
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

interface OpenLibraryDoc {
  title?: string;
  author_name?: string[];
  publisher?: string[];
  first_publish_year?: number;
  subject?: string[];
  key?: string;
  cover_i?: number;
  isbn?: string[];
}

function upgradeGoogleCoverUrl(rawUrl: string): string {
  let url = rawUrl.replace(/^http:\/\//i, 'https://');
  url = url.replace('&edge=curl', '');
  if (url.includes('zoom=1')) {
    url = url.replace('zoom=1', 'zoom=2');
  }
  return url;
}

function extractYear(rawDate?: string | number): string {
  if (!rawDate) return '';
  const match = String(rawDate).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return match ? match[1] : '';
}

function pickGoogleIsbn(ids?: { type?: string; identifier?: string }[]): string {
  if (!ids || ids.length === 0) return '';
  const isbn13 = ids.find((i) => i.type === 'ISBN_13' && i.identifier);
  if (isbn13?.identifier) return isbn13.identifier;
  const isbn10 = ids.find((i) => i.type === 'ISBN_10' && i.identifier);
  return isbn10?.identifier ?? '';
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

async function queryGoogleBooks(query: string): Promise<BookMetadataCandidate[]> {
  const endpoint = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=8`;
  const data = await fetchJsonWithTimeout<{ items?: GoogleBooksItem[] }>(endpoint);
  const items = data.items ?? [];

  const results: BookMetadataCandidate[] = [];
  for (const item of items) {
    const info = item.volumeInfo;
    if (!info?.title) continue;
    const links = info.imageLinks;
    const rawCover =
      links?.large ||
      links?.medium ||
      links?.thumbnail ||
      links?.small ||
      links?.smallThumbnail;

    results.push({
      title: info.title,
      author: info.authors?.join(', ') || '',
      publisher: info.publisher || '',
      publishedYear: extractYear(info.publishedDate),
      genre: info.categories?.[0] || '',
      isbn: pickGoogleIsbn(info.industryIdentifiers),
      description: info.description ? info.description.slice(0, 420) : '',
      coverUrl: rawCover ? upgradeGoogleCoverUrl(rawCover) : '',
      source: 'Google Books',
      pageUrl: info.canonicalVolumeLink || info.infoLink || 'https://books.google.com',
    });
  }
  return results;
}

async function queryOpenLibrary(query: string): Promise<BookMetadataCandidate[]> {
  const endpoint = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=8`;
  const data = await fetchJsonWithTimeout<{ docs?: OpenLibraryDoc[] }>(endpoint);
  const docs = data.docs ?? [];

  const results: BookMetadataCandidate[] = [];
  for (const doc of docs) {
    if (!doc.title) continue;
    const preferredIsbn =
      doc.isbn?.find((code) => code.replace(/\D/g, '').length === 13) ||
      doc.isbn?.[0] ||
      '';

    results.push({
      title: doc.title,
      author: doc.author_name?.join(', ') || '',
      publisher: doc.publisher?.[0] || '',
      publishedYear: extractYear(doc.first_publish_year),
      genre: doc.subject?.[0] || '',
      isbn: preferredIsbn,
      description: '',
      coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : '',
      source: 'Open Library',
      pageUrl: doc.key ? `https://openlibrary.org${doc.key}` : 'https://openlibrary.org',
    });
  }
  return results;
}

/**
 * Busca información completa de un libro (año, autor, género, editorial, ISBN, portada)
 * en Google Books y Open Library como respaldo.
 */
export async function searchBookInfoOnline(params: {
  title: string;
  author?: string;
  isbn?: string;
}): Promise<BookMetadataCandidate[]> {
  const cleanTitle = params.title.trim();
  const cleanAuthor = params.author?.trim() ?? '';
  const cleanIsbn = (params.isbn ?? '').replace(/[^0-9X]/gi, '');

  const queries: string[] = [];
  if (cleanTitle) {
    queries.push(cleanAuthor ? `${cleanTitle} ${cleanAuthor}` : cleanTitle);
  }
  if (cleanIsbn.length >= 10) {
    queries.unshift(`isbn:${cleanIsbn}`);
  }

  if (queries.length === 0) {
    return [];
  }

  const collected: BookMetadataCandidate[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (items: BookMetadataCandidate[]) => {
    for (const item of items) {
      const key = `${item.source}:${item.title.toLowerCase()}:${item.author.toLowerCase()}:${item.publishedYear}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        collected.push(item);
      }
    }
  };

  for (const q of queries) {
    try {
      const googleHits = await queryGoogleBooks(q);
      pushUnique(googleHits);
    } catch {
      // Silencioso para intentar respaldo en Open Library
    }

    if (collected.length >= 4) break;

    try {
      const olQuery = q.startsWith('isbn:') ? q.replace('isbn:', '') : q;
      const olHits = await queryOpenLibrary(olQuery);
      pushUnique(olHits);
    } catch {
      // Continuar con siguiente consulta
    }

    if (collected.length >= 4) break;
  }

  return collected.slice(0, 6);
}

/**
 * Busca exclusivamente candidatos con imagen de portada válida.
 */
export async function searchBookCoversOnline(params: {
  title: string;
  author?: string;
  isbn?: string;
}): Promise<BookCoverCandidate[]> {
  const metadata = await searchBookInfoOnline(params);
  return metadata
    .filter((item) => Boolean(item.coverUrl))
    .map((item) => ({
      title: item.title,
      author: item.author || 'Autor no especificado',
      source: item.source,
      pageUrl: item.pageUrl,
      coverUrl: item.coverUrl,
    }));
}

/**
 * Descarga la ficha del libro como archivo JSON local.
 */
export function downloadBookInfoJson(data: {
  title: string;
  author: string;
  publishedYear?: string;
  genre?: string;
  category?: string;
  publisher?: string;
  isbn?: string;
  description?: string;
  coverUrl?: string;
  source?: string;
  pageUrl?: string;
}) {
  const slug = data.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const payload = {
    titulo: data.title,
    autor: data.author,
    anio: data.publishedYear || null,
    genero: data.genre || data.category || null,
    categoria: data.category || null,
    editorial: data.publisher || null,
    isbn: data.isbn || null,
    sinopsis: data.description || null,
    portada: data.coverUrl || null,
    fuente: data.source || 'PercyBooks',
    urlFuente: data.pageUrl || null,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug || 'libro'}-ficha.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
