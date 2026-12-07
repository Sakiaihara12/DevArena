import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Avatar, Button, Chip, Panel } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { COLORS } from '../components/ui/theme';

// Halaman Profil: ganti username dan foto profil.

const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
const MAX_SIZE = 2 * 1024 * 1024; // 2 MB, sama dengan validasi backend
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];

// Upload file harus pakai FormData, jadi tidak lewat apiRequest (yang selalu mengirim JSON)
async function uploadAvatarFile(file) {
  const form = new FormData();
  form.append('avatar', file);
  const response = await fetch(`${API_URL}/profile/avatar`, {
    method: 'POST',
    headers: { Accept: 'application/json', Authorization: `Bearer ${sessionStorage.getItem('devarena_token')}` },
    body: form,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.errors?.avatar?.[0] || payload.message || `Upload gagal (${response.status})`);
  }
  return payload;
}

function StatBox({ label, value, color = COLORS.text }) {
  return (
    <div className="flex flex-col rounded-[12px] border-2 border-da-line bg-da-inset px-4 py-3">
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-da-dim">{label}</span>
      <span className="font-display text-2xl font-extrabold" style={{ color }}>{value}</span>
    </div>
  );
}

export default function ProfilePage() {
  const { user, apiRequest, refreshUser } = useGame();
  const fileInput = useRef(null);

  const [profile, setProfile] = useState(null);
  const [name, setName] = useState(user?.name || '');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');

  const [preview, setPreview] = useState(null); // { file, url } sebelum di-upload
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    apiRequest('/profile').then((p) => setProfile(p?.data ?? null)).catch(() => {});
  }, [apiRequest]);

  useEffect(() => { setName(user?.name || ''); }, [user?.name]);

  // bersihkan URL preview supaya tidak bocor memori
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  const notify = (text) => { setToast(text); setTimeout(() => setToast(''), 2500); };

  const saveName = async (e) => {
    e.preventDefault();
    setNameBusy(true);
    setNameError('');
    try {
      await apiRequest('/profile', { method: 'PATCH', body: { name: name.trim() } });
      await refreshUser();
      notify('Username berhasil diganti.');
    } catch (err) {
      setNameError(err.errors?.name?.[0] || err.message);
    } finally {
      setNameBusy(false);
    }
  };

  // Dipakai oleh pilih file biasa maupun drag & drop
  const takeFile = (file) => {
    if (!file) return;
    setPhotoError('');
    if (!ACCEPT.includes(file.type)) { setPhotoError('Format foto harus jpg, png, atau webp.'); return; }
    if (file.size > MAX_SIZE) { setPhotoError('Ukuran foto maksimal 2 MB.'); return; }
    setPreview({ file, url: URL.createObjectURL(file) });
  };

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // supaya file yang sama bisa dipilih lagi
    takeFile(file);
  };

  // ===== Drag & drop =====
  // dragDepth menghitung masuk/keluar elemen anak supaya highlight tidak berkedip
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');

  const onDragEnter = (e) => {
    if (!hasFiles(e) || photoBusy) return;
    e.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };
  const onDragOver = (e) => {
    if (!hasFiles(e) || photoBusy) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };
  const onDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };
  const onDrop = (e) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (photoBusy) return;
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 1) setPhotoError('Cukup satu foto saja. Foto pertama yang dipakai.');
    takeFile(files[0]);
  };

  // File yang dilepas di luar kotak foto jangan sampai dibuka browser (halaman jadi pindah)
  useEffect(() => {
    const block = (e) => { if (Array.from(e.dataTransfer?.types || []).includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => { window.removeEventListener('dragover', block); window.removeEventListener('drop', block); };
  }, []);

  const savePhoto = async () => {
    if (!preview) return;
    setPhotoBusy(true);
    setPhotoError('');
    try {
      await uploadAvatarFile(preview.file);
      await refreshUser();
      setPreview(null);
      notify('Foto profil tersimpan.');
    } catch (err) {
      setPhotoError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    setPhotoError('');
    try {
      await apiRequest('/profile/avatar', { method: 'DELETE' });
      await refreshUser();
      notify('Foto profil dihapus.');
    } catch (err) {
      setPhotoError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const stats = profile?.stats;
  const displayName = user?.name || 'Player';
  const nameChanged = name.trim() !== (user?.name || '');

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto flex max-w-[1000px] flex-col gap-6 px-4 py-8 lg:py-10">
        <div>
          <p className="font-mono text-sm text-da-cyan">// profil pemain</p>
          <h1 className="font-display text-[40px] font-extrabold leading-tight">Profil saya</h1>
        </div>

        {toast && <p role="status" className="da-pop-in rounded-[12px] border-2 border-da-green px-4 py-2 font-body text-sm text-da-green">{toast}</p>}

        <div className="grid items-start gap-6 md:grid-cols-[320px_1fr]">
          {/* ===== Foto profil ===== */}
          <Panel
            className="relative flex flex-col items-center gap-4 rounded-[22px] p-6 text-center"
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
          >
            {dragging && (
              <div className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-[18px] border-3 border-dashed border-da-cyan bg-[#0a0c1a]/85" aria-hidden>
                <span className="font-display text-4xl font-extrabold text-da-cyan">⤓</span>
                <span className="font-display text-lg font-extrabold text-da-text">Lepas foto di sini</span>
                <span className="font-mono text-[11px] text-da-muted">jpg / png / webp · maks 2 MB</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="group relative cursor-pointer rounded-[34px] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-da-cyan"
              aria-label="Pilih foto profil"
            >
              <Avatar name={displayName} src={preview?.url || user?.avatar_url} color={COLORS.cyan} size={140} />
              <span className="absolute inset-0 flex items-center justify-center rounded-[38px] bg-[#0a0c1a]/60 font-display text-sm font-extrabold text-da-text opacity-0 transition-opacity group-hover:opacity-100">
                Ganti foto
              </span>
            </button>
            <input ref={fileInput} type="file" accept={ACCEPT.join(',')} onChange={pickFile} className="hidden" />

            <div>
              <p className="font-display text-2xl font-extrabold">{displayName}</p>
              <p className="font-mono text-xs text-da-muted">{user?.email}</p>
            </div>

            {preview ? (
              <div className="flex w-full flex-col gap-2">
                <p className="font-body text-xs text-da-yellow">Preview: foto belum disimpan</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" onClick={() => setPreview(null)} disabled={photoBusy}>Batal</Button>
                  <Button variant="cta" onClick={savePhoto} disabled={photoBusy}>{photoBusy ? 'Mengupload...' : 'Simpan foto'}</Button>
                </div>
              </div>
            ) : (
              <div className="flex w-full flex-col gap-2">
                <Button onClick={() => fileInput.current?.click()} disabled={photoBusy}>Upload foto</Button>
                {user?.avatar_url && (
                  <Button variant="danger" onClick={removePhoto} disabled={photoBusy}>Hapus foto</Button>
                )}
              </div>
            )}
            <p className="font-mono text-[10px] text-da-dim">klik atau seret foto ke kotak ini · jpg / png / webp · maks 2 MB</p>
            {photoError && <p role="alert" className="w-full rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{photoError}</p>}
          </Panel>

          <div className="flex flex-col gap-6">
            {/* ===== Username ===== */}
            <Panel className="flex flex-col gap-4 rounded-[22px] p-6">
              <h2 className="font-display text-xl font-extrabold">Username</h2>
              <form onSubmit={saveName} className="flex flex-col gap-3">
                <label className="flex items-center gap-2.5 rounded-[12px] border-2 border-da-line bg-da-inset px-3 focus-within:border-da-cyan">
                  <span className="font-mono text-sm font-bold text-da-cyan" aria-hidden>#</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={30}
                    className="h-12 min-w-0 flex-1 bg-transparent font-body text-base text-da-text outline-none"
                    aria-label="Username"
                    required
                  />
                  <span className="font-mono text-[10px] text-da-faint">{name.length}/30</span>
                </label>
                <p className="font-mono text-[11px] text-da-dim">3–30 karakter: huruf, angka, spasi, titik, _ dan -. Harus unik.</p>
                {nameError && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{nameError}</p>}
                <Button type="submit" variant="cta" className="self-start" disabled={nameBusy || !nameChanged || name.trim().length < 3}>
                  {nameBusy ? 'Menyimpan...' : 'Simpan username'}
                </Button>
              </form>
            </Panel>

            {/* ===== Statistik ===== */}
            <Panel className="flex flex-col gap-4 rounded-[22px] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold">Statistik</h2>
                {stats && <Chip className="bg-da-inset">WR {stats.win_rate}%</Chip>}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatBox label="Match" value={stats?.matches_played ?? '–'} />
                <StatBox label="Menang" value={stats?.wins ?? '–'} color={COLORS.green} />
                <StatBox label="Kalah" value={stats?.losses ?? '–'} color={COLORS.pink} />
                <StatBox label="Koleksi" value={profile ? profile.collection.cards_owned : '–'} color={COLORS.cyan} />
              </div>
            </Panel>
          </div>
        </div>
      </main>
    </ArenaBackground>
  );
}