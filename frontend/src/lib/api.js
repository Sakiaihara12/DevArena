// Satu-satunya tempat pengaturan koneksi ke backend Laravel.
// Dipakai oleh GameContext (pemain), adminKit (admin), dan halaman yang perlu upload file.
const rawUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api' : '');

if (!rawUrl) {
  console.error('[DevArena] VITE_API_URL belum diisi. Isi di file .env sebelum menjalankan npm run build.');
}

export const API_URL = rawUrl.replace(/\/$/, '');

// Penyimpanan token di sessionStorage (dibungkus try/catch: bisa gagal di mode privat / storage diblokir)
export function createTokenStore(key) {
  return {
    get: () => { try { return sessionStorage.getItem(key); } catch { return null; } },
    set: (value) => {
      try {
        if (value) sessionStorage.setItem(key, value);
        else sessionStorage.removeItem(key);
      } catch { /* abaikan */ }
    },
  };
}

export const playerToken = createTokenStore('devarena_token');

/**
 * Request ke API.
 * - body objek biasa  → dikirim sebagai JSON
 * - body FormData     → dikirim apa adanya (untuk upload file; browser yang mengisi Content-Type)
 * - onUnauthorized    → dipanggil saat server membalas 401 (misalnya untuk menghapus token kedaluwarsa)
 * Error yang dilempar membawa .status dan .errors (pesan validasi Laravel per field).
 */
export async function apiFetch(path, { method = 'GET', body, token, onUnauthorized } = {}) {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const hasJsonBody = body !== undefined && !isForm;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
  });

  const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) onUnauthorized?.();
    const error = new Error(payload.message || `Request gagal (${response.status})`);
    error.status = response.status;
    error.errors = payload.errors || {};
    throw error;
  }

  return payload;
}
