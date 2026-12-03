
## Integrasi Laravel API

1. Pastikan backend Laravel berjalan di `http://127.0.0.1:8000`.
2. Salin `.env.example` menjadi `.env` di folder frontend (jika belum ada).
3. Pastikan `VITE_API_URL=http://127.0.0.1:8000/api`.
4. Jalankan `npm install`, lalu `npm run dev`.

Token login disimpan di `sessionStorage` browser dan otomatis dihapus saat logout. Login dan register menggunakan endpoint Laravel. Halaman kartu, inventory, gacha, deck, lobby, battle server, dan riwayat memakai endpoint yang tercantum di `API.md` backend.

Catatan: ukuran deck mengikuti aturan backend, yaitu 15 kartu. Perubahan deck dilakukan pada draft deck baru agar deck aktif bawaan tidak diubah langsung.
