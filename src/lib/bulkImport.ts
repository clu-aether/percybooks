import type { WorkBook } from 'xlsx';
import type { Book } from '../types/erp';

const ALLOWED_CATEGORIES: Book['category'][] = [
  'Literatura',
  'Negocios',
  'Historia',
  'Infantil y Juvenil',
  'Académico',
  'Arte y Diseño',
  'Manga y Cómics',
];

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
}

function mapCategory(raw: string): Book['category'] {
  const n = raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const found = ALLOWED_CATEGORIES.find(
    (c) =>
      c
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') === n
  );
  if (found) return found;
  if (n.includes('negoci') || n.includes('econom') || n.includes('financ')) return 'Negocios';
  if (n.includes('histor')) return 'Historia';
  if (n.includes('infant') || n.includes('juvenil') || n.includes('nino')) return 'Infantil y Juvenil';
  if (n.includes('academ') || n.includes('educ') || n.includes('cienc')) return 'Académico';
  if (n.includes('art') || n.includes('disen')) return 'Arte y Diseño';
  if (n.includes('manga') || n.includes('comic') || n.includes('historieta')) return 'Manga y Cómics';
  return 'Literatura';
}

function computeStatus(stock: number, minStock: number): Book['status'] {
  if (stock <= 0) return 'Agotado';
  if (stock <= minStock) return 'Stock bajo';
  return 'Disponible';
}

function parsePrice(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, raw);
  const s = String(raw ?? '').replace(/[^0-9,.-]/g, '');
  if (!s) return 0;
  const normalized =
    s.includes(',') && s.includes('.')
      ? s.replace(/,/g, '')
      : s.replace(',', '.');
  return Math.max(0, Number(normalized) || 0);
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function buildBookFromRecord(
  record: Record<string, unknown>,
  rowIndex: number
): { book?: Book; error?: string } {
  const rawNorm: Record<string, unknown> = {};
  const norm: Record<string, string> = {};
  for (const [k, v] of Object.entries(record)) {
    const key = normalizeHeader(k);
    rawNorm[key] = v;
    norm[key] = v == null ? '' : String(v).trim();
  }

  // Skip fully blank rows (common in Excel templates)
  const hasAnyValue = Object.values(norm).some((val) => val.length > 0);
  if (!hasAnyValue) {
    return {};
  }

  const title = norm.titulo || norm.title || norm.nombre || norm.libro || '';
  if (!title) {
    return { error: `Fila ${rowIndex}: falta el título del libro.` };
  }

  const isbn =
    norm.isbn || norm.isbn13 || norm.codigo || `978-612-${String(Date.now() + rowIndex).slice(-7)}`;
  const author = norm.autor || norm.author || 'Por asignar';
  const publisher = norm.editorial || norm.publisher || 'Editorial demo';
  const category = mapCategory(norm.categoria || norm.category || 'Literatura');
  const publishedYear = norm.anio || norm.ano || norm.year || norm.publicacion || undefined;
  const genre = norm.genero || norm.genre || undefined;
  const description = norm.descripcion || norm.description || norm.sinopsis || undefined;
  const coverUrl = norm.portada || norm.cover_url || norm.coverurl || undefined;

  const cost = parsePrice(
    rawNorm.precio_compra ?? rawNorm.compra ?? rawNorm.cost ?? rawNorm.costo ?? 0
  );
  const price = parsePrice(
    rawNorm.precio_venta ?? rawNorm.venta ?? rawNorm.price ?? rawNorm.precio ?? 0
  );

  const stock = Math.max(
    0,
    Math.floor(parsePrice(rawNorm.stock ?? rawNorm.cantidad ?? 0))
  );
  const minStock = Math.max(
    0,
    Math.floor(parsePrice(rawNorm.stock_minimo ?? rawNorm.minimo ?? rawNorm.min_stock ?? 5) || 5)
  );

  const formatRaw = (norm.formato || norm.format || norm.encuadernacion || '').toLowerCase();
  const format: Book['format'] = formatRaw.includes('dura') || formatRaw.includes('cartone')
    ? 'Tapa dura'
    : formatRaw.includes('grapa')
      ? 'Grapa'
      : formatRaw.includes('bolsillo')
        ? 'Bolsillo'
        : 'Tapa blanda';

  const typeRaw = (norm.tipo || norm.tipo_obra || norm.work_type || '').toLowerCase();
  const workType: Book['workType'] = typeRaw.includes('manga')
    ? 'Manga'
    : typeRaw.includes('comic') || typeRaw.includes('histor')
      ? 'Cómic'
      : 'Novela';

  const storeLocation = norm.ubicacion || norm.ubicacion_tienda || norm.store_location || undefined;
  const saga = norm.saga || undefined;
  const sagaNumberRaw = norm.numero_saga ?? norm.saga_number;
  const sagaNumber =
    sagaNumberRaw !== undefined && sagaNumberRaw !== '' && Number.isFinite(Number(sagaNumberRaw))
      ? Number(sagaNumberRaw)
      : undefined;
  const edition = norm.edicion || norm.edition || undefined;

  const seriesName = norm.serie || norm.nombre_serie || norm.series_name || undefined;
  const volNumRaw = norm.volumen || norm.tomo || norm.numero_volumen || norm.volume_number;
  const volumeNumber =
    volNumRaw !== undefined && volNumRaw !== '' && Number.isFinite(Number(volNumRaw))
      ? Number(volNumRaw)
      : undefined;
  const issueNumRaw = norm.entrega || norm.numero_entrega || norm.issue_number;
  const issueNumber =
    issueNumRaw !== undefined && issueNumRaw !== '' && Number.isFinite(Number(issueNumRaw))
      ? Number(issueNumRaw)
      : undefined;

  const writer = norm.guionista || norm.writer || undefined;
  const artist = norm.dibujante || norm.artist || undefined;
  const variantRaw = (norm.portada_variante || norm.variante || '').toLowerCase();
  const variantCover = variantRaw === 'si' || variantRaw === 'sí' || variantRaw === 'true' || variantRaw === '1';
  const variantCode = norm.codigo_variante || norm.variant_code || undefined;

  const spinePalette = ['#1E40AF', '#0F172A', '#334155', '#1E3A8A', '#0D47A1'];

  return {
    book: {
      id: `bk-bulk-${Date.now()}-${rowIndex}`,
      title,
      author,
      isbn,
      publisher,
      workType,
      storeLocation,
      saga,
      sagaNumber,
      edition,
      seriesName,
      volumeNumber,
      comicUniverse: (norm.universo as Book['comicUniverse']) || undefined,
      mainCharacter: norm.personaje || norm.grupo || undefined,
      comicSeries: norm.cabecera || undefined,
      comicVolume: norm.volumen_comic || undefined,
      issueNumber,
      storyArc: norm.arco || norm.evento || undefined,
      writer,
      artist,
      variantCover: variantCover || undefined,
      variantCode,
      category,
      format,
      cost,
      price,
      stock,
      minStock,
      soldThisMonth: 0,
      publishedYear,
      genre,
      description,
      coverUrl,
      spineColor: spinePalette[rowIndex % spinePalette.length],
      status: computeStatus(stock, minStock),
    },
  };
}

export async function parseBulkInventoryFile(
  file: File
): Promise<{ valid: Book[]; errors: string[] }> {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  const valid: Book[] = [];
  const errors: string[] = [];

  // Native Excel (.xlsx / .xls) parsing
  if (ext === 'xlsx' || ext === 'xls') {
    const XLSX = await import('xlsx');
    let workbook: WorkBook;
    try {
      const buffer = await file.arrayBuffer();
      workbook = XLSX.read(buffer, { type: 'array' });
    } catch {
      return { valid: [], errors: ['No se pudo leer el archivo Excel. Verifica que no esté dañado.'] };
    }

    const preferredSheet =
      workbook.SheetNames.find((name) => normalizeHeader(name) === 'inventario') ??
      workbook.SheetNames[0];
    const worksheet = preferredSheet ? workbook.Sheets[preferredSheet] : undefined;
    if (!worksheet) {
      return { valid: [], errors: ['El archivo Excel no contiene hojas válidas.'] };
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });
    if (rows.length === 0) {
      return {
        valid: [],
        errors: ['La hoja principal no contiene filas de libros para importar.'],
      };
    }

    rows.forEach((row, idx) => {
      const res = buildBookFromRecord(row, idx + 2);
      if (res.book) valid.push(res.book);
      if (res.error) errors.push(res.error);
    });
    return { valid, errors };
  }

  const text = await file.text();
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { valid: [], errors: ['El archivo está vacío.'] };
  }

  if (ext === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { valid: [], errors: ['El archivo JSON no tiene un formato válido.'] };
    }
    const items = Array.isArray(parsed) ? parsed : [parsed];
    items.forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Elemento ${idx + 1}: estructura inválida.`);
        return;
      }
      const res = buildBookFromRecord(item as Record<string, unknown>, idx + 1);
      if (res.book) valid.push(res.book);
      if (res.error) errors.push(res.error);
    });
    return { valid, errors };
  }

  // CSV / TSV parsing (also handles semicolon-delimited CSV from Spanish Excel)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      valid: [],
      errors: ['El archivo debe incluir una fila de encabezados y al menos un libro.'],
    };
  }

  const firstLine = lines[0];
  const delimiter =
    ext === 'tsv' || (firstLine.includes('\t') && !firstLine.includes(','))
      ? '\t'
      : firstLine.includes(';') && firstLine.split(';').length >= firstLine.split(',').length
        ? ';'
        : ',';

  const headers = parseCsvLine(firstLine, delimiter).map(normalizeHeader);

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i], delimiter);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) record[h] = cells[idx] ?? '';
    });
    const res = buildBookFromRecord(record, i + 1);
    if (res.book) valid.push(res.book);
    if (res.error) errors.push(res.error);
  }

  return { valid, errors };
}

export async function downloadBulkTemplateExcel(): Promise<void> {
  const XLSX = await import('xlsx');
  const headers = [
    'titulo',
    'autor',
    'isbn',
    'categoria',
    'precio_compra',
    'precio_venta',
    'stock',
    'stock_minimo',
    'anio',
    'genero',
    'editorial',
  ];

  const sampleRows = [
    [
      'La ciudad y los perros',
      'Mario Vargas Llosa',
      '978-612-4090-11-2',
      'Literatura',
      28.0,
      49.9,
      15,
      5,
      1963,
      'Novela',
      'Alfaguara',
    ],
    [
      'Hábitos atómicos',
      'James Clear',
      '978-84-18118-03-6',
      'Negocios',
      35.0,
      69.0,
      20,
      6,
      2018,
      'Desarrollo personal',
      'Diana',
    ],
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);

  // Explicit column widths so every column renders neatly in Excel without clipping
  ws['!cols'] = [
    { wch: 30 }, // titulo
    { wch: 24 }, // autor
    { wch: 20 }, // isbn
    { wch: 20 }, // categoria
    { wch: 15 }, // precio_compra
    { wch: 15 }, // precio_venta
    { wch: 10 }, // stock
    { wch: 14 }, // stock_minimo
    { wch: 10 }, // anio
    { wch: 22 }, // genero
    { wch: 18 }, // editorial
  ];

  // Ensure prices display with 2 decimals (0.00) and ISBN stays text
  for (let row = 2; row <= sampleRows.length + 1; row += 1) {
    const isbnCell = ws[`C${row}`];
    if (isbnCell) isbnCell.t = 's';

    const costCell = ws[`E${row}`];
    if (costCell) costCell.z = '0.00';

    const priceCell = ws[`F${row}`];
    if (priceCell) priceCell.z = '0.00';

    const stockCell = ws[`G${row}`];
    if (stockCell) stockCell.z = '0';

    const minStockCell = ws[`H${row}`];
    if (minStockCell) minStockCell.z = '0';

    const yearCell = ws[`I${row}`];
    if (yearCell) yearCell.z = '0';
  }

  ws['!autofilter'] = { ref: `A1:K${sampleRows.length + 1}` };

  const guideData = [
    ['Columna', 'Obligatoria', 'Formato / Ejemplo', 'Notas'],
    ['titulo', 'Sí', 'La ciudad y los perros', 'Nombre completo del libro'],
    ['autor', 'No', 'Mario Vargas Llosa', 'Si se deja vacío se asigna "Por asignar"'],
    ['isbn', 'No', '978-612-4090-11-2', 'Guardar como texto para no perder guiones'],
    ['categoria', 'No', 'Literatura', 'Opciones: Literatura, Negocios, Historia, Infantil y Juvenil, Académico, Arte y Diseño'],
    ['precio_compra', 'No', 28.0, 'Monto en soles (S/) con dos decimales'],
    ['precio_venta', 'No', 49.9, 'Monto en soles (S/) con dos decimales'],
    ['stock', 'No', 15, 'Número entero de ejemplares disponibles'],
    ['stock_minimo', 'No', 5, 'Umbral para alerta de stock bajo'],
    ['anio', 'No', 1963, 'Año de publicación'],
    ['genero', 'No', 'Novela', 'Género literario o temática'],
    ['editorial', 'No', 'Alfaguara', 'Nombre de la editorial'],
  ];

  const guideWs = XLSX.utils.aoa_to_sheet(guideData);
  guideWs['!cols'] = [{ wch: 18 }, { wch: 13 }, { wch: 28 }, { wch: 62 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Inventario');
  XLSX.utils.book_append_sheet(wb, guideWs, 'Guia');

  XLSX.writeFile(wb, 'plantilla-inventario-percybooks.xlsx');
}
