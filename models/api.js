const BASE_URL =
  typeof window !== 'undefined' && window.location.port === '3000'
    ? window.location.origin
    : 'http://localhost:3000';

const ALLOWED_ENTITIES = new Set([
  'programas',
  'aprendices',
  'instructores',
  'cursos',
  'matriculas',
  'calificaciones',
]);

const REQUEST_TIMEOUT_MS = 8000;
let lastStatus = null;

function assertValidEntity(entity) {
  if (!ALLOWED_ENTITIES.has(entity)) {
    throw new Error('Entidad no permitida.');
  }
}

// Peticiones fetch hacia json-server con timeout para evitar bloqueos
async function request(path, options = {}) {
  const { headers: customHeaders, ...restOptions } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...restOptions,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...customHeaders,
      },
    });
  } catch (error) {
    lastStatus = null;
    if (error?.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con el servidor.');
    }
    throw new Error(
      'No se pudo conectar con el servidor. Verifica que json-server esté activo en el puerto 3000.'
    );
  } finally {
    clearTimeout(timer);
  }

  lastStatus = response.status;

  if (!response.ok) {
    const label = response.statusText ? ` ${response.statusText}` : '';
    const err = new Error(`Error del servidor (HTTP ${response.status}${label}).`);
    err.status = response.status;
    throw err;
  }

  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const api = {
  getLastStatus: () => lastStatus,
  getAll: (entity, query = '') => {
    assertValidEntity(entity);
    return request(`/${entity}${query}`);
  },
  getById: (entity, id) => {
    assertValidEntity(entity);
    if (id === null || id === undefined || String(id).trim() === '') {
      throw new Error('ID inválido.');
    }
    return request(`/${entity}/${encodeURIComponent(id)}`);
  },
  create: (entity, data) => {
    assertValidEntity(entity);
    return request(`/${entity}`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  update: (entity, id, data) => {
    assertValidEntity(entity);
    return request(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  patch: (entity, id, data) => {
    assertValidEntity(entity);
    return request(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  remove: (entity, id) => {
    assertValidEntity(entity);
    return request(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
