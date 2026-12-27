const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export function getToken() {
  try {
    return localStorage.getItem('token');
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  } catch {
    /* storage unavailable: the user just has to log in again */
  }
}

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = form;
  } else if (body) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: payload });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }

  if (res.status === 401 && token) {
    setToken(null);
    window.location.reload();
  }
  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  signup: (email, password) =>
    request('/auth/signup', { method: 'POST', body: { email, password } }),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: { email, password } }),
  workspaces: () => request('/workspaces'),
  createWorkspace: (name) =>
    request('/workspaces', { method: 'POST', body: { name } }),
  documents: (wid) => request(`/workspaces/${wid}/documents`),
  upload: (wid, file) => {
    const form = new FormData();
    form.append('file', file);
    return request(`/workspaces/${wid}/documents`, { method: 'POST', form });
  },
  deleteDocument: (wid, did) =>
    request(`/workspaces/${wid}/documents/${did}`, { method: 'DELETE' }),
  chat: (wid, question) =>
    request(`/workspaces/${wid}/chat`, { method: 'POST', body: { question } }),
  deleteWorkspace: (wid) => request(`/workspaces/${wid}`, { method: 'DELETE' }),
};