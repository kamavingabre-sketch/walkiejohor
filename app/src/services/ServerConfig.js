/**
 * ServerConfig.js
 * Menyimpan URL server ke AsyncStorage agar bisa diubah dari pengaturan.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'server_url';
const DEFAULT_URL = 'https://xxxxxxxx.cfargotunnel.com'; // placeholder

let _cachedUrl = null;

export const ServerConfig = {
  // Ambil URL — dari cache memory, lalu AsyncStorage, lalu default
  getUrl: async () => {
    if (_cachedUrl) return _cachedUrl;
    const saved = await AsyncStorage.getItem(KEY);
    _cachedUrl = saved || DEFAULT_URL;
    return _cachedUrl;
  },

  // Simpan URL baru
  setUrl: async (url) => {
    // Bersihkan trailing slash
    const clean = url.trim().replace(/\/$/, '');
    await AsyncStorage.setItem(KEY, clean);
    _cachedUrl = clean;
  },

  // Ambil URL WebSocket (ganti https → wss, http → ws)
  getWsUrl: async () => {
    const url = await ServerConfig.getUrl();
    return url.replace(/^https/, 'wss').replace(/^http/, 'ws');
  },

  // Reset ke default
  reset: async () => {
    await AsyncStorage.removeItem(KEY);
    _cachedUrl = null;
  },

  // Test koneksi ke server
  testConnection: async (url) => {
    const clean = url.trim().replace(/\/$/, '');
    try {
      const res = await fetch(`${clean}/health`, { 
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        // timeout 5 detik
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return { ok: false, message: `Server error: ${res.status}` };
      const data = await res.json();
      return { ok: true, message: `Terhubung ✓ (${data.connections || 0} pengguna online)` };
    } catch (e) {
      if (e.name === 'AbortError') return { ok: false, message: 'Timeout — server tidak merespons' };
      return { ok: false, message: `Gagal: ${e.message}` };
    }
  },
};
