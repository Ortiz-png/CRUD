// Evita que se interprete HTML al mostrar texto
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function normalizeId(id) {
  return String(id ?? '').trim();
}

// Fecha de hoy en formato local YYYY-MM-DD
export function getTodayLocalISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return escapeHtml(isoDate);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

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
