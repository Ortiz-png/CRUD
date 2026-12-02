const BASE_URL =
  typeof window !== 'undefined' && window.location.port === '3000'
    ? window.location.origin
    : 'http://localhost:3000';

let lastStatus = null;

// Peticiones fetch hacia json-server
async function request(path, options = {}) {
  const { headers: customHeaders, ...restOptions } = options;
  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...restOptions,
      headers: {
        'Content-Type': 'application/json',
        ...customHeaders,
      },
    });
  } catch (error) {
    lastStatus = null;
    throw new Error(
      'No se pudo conectar con el servidor. Verifica que json-server esté activo en el puerto 3000.'
    );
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
  getAll: (entity, query = '') => request(`/${entity}${query}`),
  getById: (entity, id) => request(`/${entity}/${encodeURIComponent(id)}`),
  create: (entity, data) =>
    request(`/${entity}`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (entity, id, data) =>
    request(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  patch: (entity, id, data) =>
    request(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  remove: (entity, id) =>
    request(`/${entity}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
