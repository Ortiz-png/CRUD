/**
 * Escapa caracteres HTML para evitar inyección en plantillas.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Normaliza cualquier ID (numérico o string) a string para comparaciones seguras.
 */
export function normalizeId(id) {
  return String(id ?? '').trim();
}

/**
 * Retorna la fecha actual en formato local YYYY-MM-DD (sin desfase UTC).
 */
export function getTodayLocalISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formatea una fecha YYYY-MM-DD a DD/MM/YYYY legible.
 */
export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return escapeHtml(isoDate);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Ordena filas por un accessor o clave sin mutar el arreglo original.
 */
export function sortRows(rows, key, direction = 'asc', accessor = null) {
  const dir = direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const rawA = accessor ? accessor(a) : a[key];
    const rawB = accessor ? accessor(b) : b[key];

    if (typeof rawA === 'number' && typeof rawB === 'number') {
      return (rawA - rawB) * dir;
    }
    if (typeof rawA === 'boolean' && typeof rawB === 'boolean') {
      return (Number(rawA) - Number(rawB)) * dir;
    }

    const strA = String(rawA ?? '').toLowerCase();
    const strB = String(rawB ?? '').toLowerCase();
    return strA.localeCompare(strB, 'es', { numeric: true }) * dir;
  });
}

/**
 * Exporta un conjunto de columnas y filas a un archivo CSV descargable.
 */
export function exportToCsv(filename, columns, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '').replaceAll('"', '""');
    return `"${str}"`;
  };

  const headers = columns.map((col) => escapeCell(col.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((col) => {
        const value = col.exportValue ? col.exportValue(row) : row[col.key];
        return escapeCell(value);
      })
      .join(',')
  );

  const csvContent = '\uFEFF' + [headers, ...lines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
