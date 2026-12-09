const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers }
    });
  } catch {
    throw new ApiError('Não foi possível contactar a API. Confirma se o backend está ligado.', 0);
  }

  if (response.status === 204) return null;
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); }
    catch { data = { detail: text }; }
  }
  if (!response.ok) {
    const message = data?.detail || data?.message || data?.title || `O pedido falhou (HTTP ${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  listItems: (name = '') => request(`/items${name ? `?name=${encodeURIComponent(name)}` : ''}`),
  getItem: (id) => request(`/items/${id}`),
  createItem: (data) => request('/items', json('POST', data)),
  updateItem: (id, data) => request(`/items/${id}`, json('PUT', data)),
  deleteItem: (id) => request(`/items/${id}`, { method: 'DELETE' }),
  listBooks: () => request('/books'),
  getBook: (id) => request(`/books/${id}`),
  createBook: (data) => request('/books', json('POST', data)),
  updateBook: (id, data) => request(`/books/${id}`, json('PUT', data)),
  deleteBook: (id) => request(`/books/${id}`, { method: 'DELETE' })
};
