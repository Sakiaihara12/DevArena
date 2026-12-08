import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, Chip, Panel, Tag } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { COLORS, RARITY, effectInfo, initials } from '../components/ui/theme';

// Halaman Profil v2 (referensi: kartu profil dua kolom).
// Kiri: foto besar + info akun + kartu andalan. Kanan: nama, rank, tombol aksi, tab Ringkasan / Pengaturan.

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

const KIND_LABEL = { bot: 'vs Bot', pvp: 'PvP 1v1', ffa: 'FFA', team: 'Tim 2v2' };

function timeAgo(value) {
  if (!value) return '–';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))} mnt lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 172800) return 'kemarin';
  return `${Math.floor(diff / 86400)} hari lalu`;
}

// Judul bagian kecil dengan garis, seperti "WORK" / "SKILLS" di referensi
function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-3">
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-da-dim">{children}</span>
      <span className="h-0.5 flex-1 bg-da-line" aria-hidden />
    </div>
  );
}

function InfoRow({ label, children }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-baseline gap-3 py-1.5">
      <span className="font-body text-sm text-da-muted">{label}</span>
      <span className="min-w-0 break-words font-body text-sm font-bold text-da-text">{children}</span>
    </div>
  );
}

function StatTile({ label, value, color = COLORS.text }) {
  return (
    <div className="flex flex-col rounded-[12px] border-2 border-da-line bg-da-inset px-4 py-3">
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-da-dim">{label}</span>
      <span className="font-display text-2xl font-extrabold leading-8" style={{ color }}>{value}</span>
    </div>
  );
}

function Stars({ value }) {
  // value 0–5, boleh pecahan (contoh 3.4 → 3 penuh + 1 setengah)
  return (
    <span className="flex gap-0.5 text-xl leading-none" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative">
            <span className="text-da-line">★</span>
            <span className="absolute inset-0 overflow-hidden text-da-yellow" style={{ width: `${fill * 100}%` }}>★</span>
          </span>
        );
      })}
    </span>
  );
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, apiRequest, refreshUser, inventory = [], history = [], refreshHistory } = useGame();
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const [tab, setTab] = useState('ringkasan');
  const [rank, setRank] = useState(null);
  const [brokenSrc, setBrokenSrc] = useState(null);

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
    apiRequest('/leaderboard').then((p) => setRank(p?.me ?? null)).catch(() => {});
    refreshHistory?.().catch(() => {});
  }, [apiRequest, refreshHistory]);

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
  const photo = preview?.url || user?.avatar_url;
  const showPhoto = photo && brokenSrc !== photo;
  const joined = user?.created_at ? new Date(user.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '–';
  const recent = history.slice(0, 5);

  // 5 kartu andalan: rarity tertinggi, lalu level, lalu attack
  const bestCards = useMemo(
    () => [...inventory].sort((a, b) => (b.rarity - a.rarity) || (b.level - a.level) || (b.attack - a.attack)).slice(0, 5),
    [inventory],
  );

  const openSettings = () => {
    setTab('pengaturan');
    setTimeout(() => nameInput.current?.focus(), 50);
  };

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto flex max-w-[1120px] flex-col gap-5 px-4 py-8 lg:py-10">
        <p className="font-mono text-sm text-da-cyan">Profil Pemain</p>

        {toast && <p role="status" className="da-pop-in rounded-[12px] border-2 border-da-green px-4 py-2 font-body text-sm text-da-green">{toast}</p>}

        <Panel className="grid gap-8 rounded-[24px] p-5 sm:p-8 md:grid-cols-[280px_1fr]">
          {/* ================= Kolom kiri ================= */}
          <aside className="flex flex-col gap-6">
            {/* Foto besar: klik atau seret foto ke sini */}
            <div
              className="relative"
              onDragEnter={onDragEnter}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="group relative block aspect-square w-full cursor-pointer overflow-hidden rounded-[20px] border-3 border-da-ink shadow-pop focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-da-cyan"
                style={{ background: showPhoto ? COLORS.inset : `linear-gradient(135deg, ${COLORS.cyan}, #a855f7)` }}
                aria-label="Ganti foto profil"
              >
                {showPhoto ? (
                  <img src={photo} alt={`Foto profil ${displayName}`} className="size-full object-cover" onError={() => setBrokenSrc(photo)} />
                ) : (
                  <span className="flex size-full items-center justify-center font-display text-[96px] font-extrabold text-da-ink">{initials(displayName)}</span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-[#0a0c1a]/75 py-2.5 text-center font-display text-sm font-extrabold text-da-text opacity-0 transition-opacity group-hover:opacity-100">
                  Ganti foto
                </span>
              </button>
              {dragging && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[20px] border-3 border-dashed border-da-cyan bg-[#0a0c1a]/85" aria-hidden>
                  <span className="font-display text-4xl font-extrabold text-da-cyan">⤓</span>
                  <span className="font-display text-base font-extrabold">Lepas foto di sini</span>
                </div>
              )}
              <input ref={fileInput} type="file" accept={ACCEPT.join(',')} onChange={pickFile} className="hidden" />
            </div>

            {preview ? (
              <div className="flex flex-col gap-2 rounded-[14px] border-2 border-da-yellow bg-[#2e2a17] p-3">
                <p className="font-body text-xs font-bold text-da-yellow">Preview: foto belum disimpan</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setPreview(null)} disabled={photoBusy}>Batal</Button>
                  <Button variant="cta" size="sm" onClick={savePhoto} disabled={photoBusy}>{photoBusy ? 'Upload...' : 'Simpan foto'}</Button>
                </div>
              </div>
            ) : (
              <p className="-mt-3 text-center font-mono text-[10px] text-da-dim">klik atau seret foto · jpg / png / webp · maks 2 MB</p>
            )}
            {photoError && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{photoError}</p>}

            <section className="flex flex-col gap-1">
              <SectionLabel>Info akun</SectionLabel>
              <InfoRow label="Email">{user?.email || '–'}</InfoRow>
              <InfoRow label="Bergabung">{joined}</InfoRow>
              <InfoRow label="Gold"><span className="text-da-yellow">{Number(user?.gold ?? 0).toLocaleString('id-ID')}</span></InfoRow>
              <InfoRow label="Pity gacha">{profile ? `${profile.gacha.pity_counter} / ${profile.gacha.pity_limit}` : '–'}</InfoRow>
              <InfoRow label="Deck aktif">{profile?.active_deck ? `${profile.active_deck.name} (${profile.active_deck.card_count}/15)` : '–'}</InfoRow>
            </section>

            <section className="flex flex-col gap-2">
              <SectionLabel>Kartu andalan</SectionLabel>
              {bestCards.length === 0 && <p className="font-body text-sm text-da-dim">Belum ada kartu.</p>}
              {bestCards.map((card) => (
                <div key={card.id} className="flex items-center gap-2.5">
                  <span className="h-5 w-1.5 shrink-0 rounded-full" style={{ background: RARITY[card.rarity]?.color }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-body text-sm font-bold">{card.name}</span>
                  <span className="font-mono text-[10px]" style={{ color: RARITY[card.rarity]?.color }}>{card.rarity}★</span>
                  <Tag color={effectInfo(card.effect_type).color} className="text-[9px]">Lv.{card.level}</Tag>
                </div>
              ))}
            </section>
          </aside>

          {/* ================= Kolom kanan ================= */}
          <section className="flex min-w-0 flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="break-words font-display text-4xl font-extrabold leading-tight">{displayName}</h1>
                  <Chip className="bg-da-inset">{rank ? `◎ Rank PvP #${rank.rank}` : '◎ belum ber-rank'}</Chip>
                </div>
              </div>
              <button type="button" onClick={() => navigate('/leaderboard')} className="cursor-pointer font-mono text-xs text-da-muted hover:text-da-cyan">
                lihat leaderboard →
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-da-dim">Win rate</span>
              <div className="flex items-center gap-3">
                <span className="font-display text-3xl font-extrabold">{stats ? `${stats.win_rate}%` : '–'}</span>
                <Stars value={(stats?.win_rate ?? 0) / 20} />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button variant="ghost" onClick={openSettings}>✎ Ganti username</Button>
              <Button variant="ghost" onClick={() => navigate('/history')}>◷ Riwayat</Button>
            </div>

            {/* Tab */}
            <div>
              <div className="flex gap-6 border-b-2 border-da-line" role="tablist">
                {[['ringkasan', '◉ Ringkasan'], ['pengaturan', '⚙ Pengaturan']].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={`-mb-0.5 cursor-pointer border-b-3 pb-2.5 font-display text-base font-bold transition-colors ${tab === key ? 'border-da-cyan text-da-text' : 'border-transparent text-da-muted hover:text-da-text'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'ringkasan' ? (
                <div className="flex flex-col gap-6 pt-6">
                  <div className="flex flex-col gap-3">
                    <SectionLabel>Statistik</SectionLabel>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <StatTile label="Match" value={stats?.matches_played ?? '–'} />
                      <StatTile label="Menang" value={stats?.wins ?? '–'} color={COLORS.green} />
                      <StatTile label="Kalah" value={stats?.losses ?? '–'} color={COLORS.pink} />
                      <StatTile label="Koleksi" value={profile ? `${profile.collection.cards_owned}/${profile.collection.total_cards ?? '?'}` : '–'} color={COLORS.cyan} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <SectionLabel>Match terakhir</SectionLabel>
                    {recent.length === 0 && (
                      <p className="rounded-[12px] border-2 border-dashed border-da-line py-6 text-center font-body text-sm text-da-dim">
                        Belum ada match. Ayo main satu!
                      </p>
                    )}
                    {recent.map((m) => (
                      <div key={m.room_code || m.id} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 rounded-[12px] border-2 border-da-line bg-da-inset px-3 py-2.5 sm:grid-cols-[76px_1fr_90px_80px_90px]">
                        <Tag color={m.is_winner ? COLORS.green : COLORS.pink} outlined className="justify-center text-[10px]">{m.is_winner ? 'MENANG' : 'KALAH'}</Tag>
                        <span className="truncate font-body text-sm font-bold">{(m.opponents || []).join(', ') || 'Lawan'}</span>
                        <span className="hidden font-mono text-xs text-da-muted sm:block">{KIND_LABEL[m.kind] || m.mode}</span>
                        <span className="font-mono text-xs font-bold text-da-yellow">+{m.reward ?? 0} G</span>
                        <span className="hidden font-mono text-[11px] text-da-dim sm:block">{timeAgo(m.finished_at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-6 pt-6">
                  <form onSubmit={saveName} className="flex flex-col gap-3">
                    <SectionLabel>Username</SectionLabel>
                    <label className="flex items-center gap-2.5 rounded-[12px] border-2 border-da-line bg-da-inset px-3 focus-within:border-da-cyan">
                      <span className="font-mono text-sm font-bold text-da-cyan" aria-hidden>#</span>
                      <input
                        ref={nameInput}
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

                  <div className="flex flex-col gap-3">
                    <SectionLabel>Foto profil</SectionLabel>
                    <p className="font-body text-sm text-da-muted">Klik foto di kiri atau seret file gambar ke sana. Format jpg, png, atau webp, maksimal 2 MB.</p>
                    <div className="flex flex-wrap gap-3">
                      <Button onClick={() => fileInput.current?.click()} disabled={photoBusy}>Upload foto baru</Button>
                      {user?.avatar_url && <Button variant="danger" onClick={removePhoto} disabled={photoBusy}>Hapus foto</Button>}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <SectionLabel>Akun</SectionLabel>
                    <InfoRow label="Email">{user?.email} <span className="font-normal text-da-dim">(tidak bisa diubah)</span></InfoRow>
                  </div>
                </div>
              )}
            </div>
          </section>
        </Panel>
      </main>
    </ArenaBackground>
  );
}