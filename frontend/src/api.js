// Thin wrapper around fetch. Keeps the JWT in memory + localStorage and
// attaches it to every request. All calls go to /api/... and Vite proxies
// them to the backend during development.

let token = localStorage.getItem('token') || null;

export function setToken(value) {
  token = value;
  if (value) localStorage.setItem('token', value);
  else localStorage.removeItem('token');
}

export function getToken() {
  return token;
}

async function request(method, path, body) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (_e) {
    /* no body */
  }
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (username, password) => request('POST', '/auth/login', { username, password }),
  register: (username, password, role) => request('POST', '/auth/register', { username, password, role }),
  me: () => request('GET', '/auth/me'),

  listPosts: () => request('GET', '/posts'),
  createPost: (title, body) => request('POST', '/posts', { title, body }),
  updatePost: (id, title, body) => request('PUT', `/posts/${id}`, { title, body }),
  deletePost: (id) => request('DELETE', `/posts/${id}`),

  addComment: (postId, body) => request('POST', `/posts/${postId}/comments`, { body }),
  deleteComment: (id) => request('DELETE', `/comments/${id}`),

  listUsers: () => request('GET', '/users'),
  deleteUser: (id) => request('DELETE', `/users/${id}`),
};
