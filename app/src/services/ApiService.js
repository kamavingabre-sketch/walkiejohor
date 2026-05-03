/**
 * ApiService.js
 * URL server diambil dari ServerConfig (bisa diubah dari pengaturan).
 */

import { ServerConfig } from './ServerConfig';

async function apiCall(endpoint, options = {}, token = null) {
  const baseUrl = await ServerConfig.getUrl();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
  return data;
}

export const ApiService = {
  login: (userId, pin) =>
    apiCall('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userId, pin }),
    }),

  getMe: (token) =>
    apiCall('/api/auth/me', {}, token),

  getHistory: (token, { channel, page = 1, limit = 30 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (channel) params.set('channel', channel);
    return apiCall(`/api/history?${params}`, {}, token);
  },

  getChannels: () => apiCall('/api/channels'),

  getUsers: (token) => apiCall('/api/users', {}, token),

  createUser: (token, data) =>
    apiCall('/api/users', { method: 'POST', body: JSON.stringify(data) }, token),

  deleteUser: (token, userId) =>
    apiCall(`/api/users/${userId}`, { method: 'DELETE' }, token),

  updateUser: (token, userId, data) =>
    apiCall(`/api/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) }, token),
};
