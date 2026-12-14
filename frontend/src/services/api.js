
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'biblioteca_token';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function saveToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  let response;

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers
    });
  } catch {
    throw new ApiError(
      'Não foi possível contactar a API. Confirma se o backend está ligado.',
      0
    );
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new Event('auth:logout'));
  }

  if (!response.ok) {
    const message =
      data?.error ||
      data?.detail ||
      data?.message ||
      data?.title ||
      `O pedido falhou (HTTP ${response.status}).`;

    throw new ApiError(message, response.status);
  }

  return data;
}

const json = (method, body) => ({
  method,
  body: JSON.stringify(body)
});

export const api = {
  getToken,

  isAuthenticated: () => Boolean(getToken()),

  async login(email, password) {
    const data = await request('/auth/login', json('POST', {
      email,
      password
    }));

    if (!data?.token) {
      throw new ApiError('A API não devolveu um token válido.', 500);
    }

    saveToken(data.token);
    return data.user;
  },

  async register(email, password) {
    const data = await request('/auth/register', json('POST', {
      email,
      password
    }));

    if (!data?.token) {
      throw new ApiError('A API não devolveu um token válido.', 500);
    }

    saveToken(data.token);
    return data.user;
  },

  async logout() {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      clearToken();
      window.dispatchEvent(new Event('auth:logout'));
    }
  },

  listItems: (name = '') =>
    request(`/items${name ? `?name=${encodeURIComponent(name)}` : ''}`),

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
