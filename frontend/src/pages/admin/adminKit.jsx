import React, { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button, Panel, Tag } from '../../components/ui';
import { COLORS, initials } from '../../components/ui/theme';

// Bagian bersama panel admin: request API dengan token admin, layout + sidebar,
// modal, dialog konfirmasi, dan pagination.

const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
const TOKEN_KEY = 'devarena_admin_token';
const ADMIN_KEY = 'devarena_admin';

export const adminToken = {
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (token, admin) => {
    try {
      if (token) { sessionStorage.setItem(TOKEN_KEY, token); sessionStorage.setItem(ADMIN_KEY, JSON.stringify(admin || {})); }
      else { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(ADMIN_KEY); }
    } catch { /* abaikan */ }
  },
  admin: () => { try { return JSON.parse(sessionStorage.getItem(ADMIN_KEY)) || {}; } catch { return {}; } },
};

export async function adminRequest(path, { method = 'GET', body, token = adminToken.get() } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) adminToken.set(null);
    const error = new Error(payload.message || `Request gagal (${response.status})`);
    error.status = response.status;
    error.errors = payload.errors || {};
    throw error;
  }
  return payload;
}

export function timeAgo(value) {
  if (!value) return '–';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} mnt lalu`;
  if (diff < 86400) return 'hari ini';
  if (diff < 172800) return 'kemarin';
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari lalu`;
  return 'minggu lalu';
}

/* ================= Layout ================= */

const MENU = [
  { to: '/admin', icon: '::', label: 'Ringkasan', end: true },
  { to: '/admin/cards', icon: '[]', label: 'Kelola Kartu' },
  { to: '/admin/questions', icon: '??', label: 'Bank Soal' },
];

const navClass = ({ isActive }) => [
  'flex items-center gap-3 rounded-[10px] px-3 py-2.5 font-body text-[15px] font-bold transition-colors',
  isActive ? 'border-2 border-da-ink bg-da-cyan text-da-ink shadow-pop-sm' : 'border-2 border-transparent text-da-muted hover:bg-da-inset hover:text-da-text',
].join(' ');

function MenuIcon({ children, active }) {
  return (
    <span className={`flex size-7 shrink-0 items-center justify-center rounded-[7px] border-2 font-mono text-[11px] font-bold ${active ? 'border-da-ink bg-da-inset text-da-text' : 'border-da-line bg-da-inset text-da-muted'}`}>
      {children}
    </span>
  );
}

export function AdminLayout() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  if (!adminToken.get()) return <Navigate to="/admin/login" replace />;
  const admin = adminToken.admin();

  const logout = async () => {
    try { await adminRequest('/admin/logout', { method: 'POST' }); } catch { /* token mungkin sudah tidak berlaku */ }
    adminToken.set(null);
    navigate('/admin/login', { replace: true });
  };

  const sidebar = (
    <>
      <div className="flex items-center justify-between lg:block">
        <div>
          <p className="font-display text-[26px] font-extrabold leading-tight">DEV<span className="text-da-cyan">ARENA</span></p>
          <Tag color={COLORS.yellow} className="text-[10px]">ADMIN PANEL</Tag>
        </div>
        <button type="button" onClick={() => setMenuOpen((v) => !v)} className="flex size-10 cursor-pointer items-center justify-center rounded-[10px] border-2 border-da-line font-mono text-lg lg:hidden" aria-label="Buka menu">
          {menuOpen ? '×' : '≡'}
        </button>
      </div>
      <nav className={`${menuOpen ? 'flex' : 'hidden'} flex-col gap-1.5 lg:mt-6 lg:flex`} aria-label="Menu admin">
        <p className="mb-1 mt-4 font-mono text-[10px] font-bold tracking-[0.1em] text-da-faint lg:mt-0">MENU</p>
        {MENU.map((m) => (
          <NavLink key={m.to} to={m.to} end={m.end} className={navClass} onClick={() => setMenuOpen(false)}>
            {({ isActive }) => <><MenuIcon active={isActive}>{m.icon}</MenuIcon>{m.label}</>}
          </NavLink>
        ))}
        <span className="flex items-center gap-3 px-3 py-2.5 font-body text-[15px] font-bold text-da-faint" title="Belum tersedia">
          <MenuIcon>@</MenuIcon>Pemain <Tag color={COLORS.line} textColor={COLORS.muted} className="text-[9px]">opsional</Tag>
        </span>
      </nav>
      <div className={`${menuOpen ? 'flex' : 'hidden'} mt-4 items-center gap-2.5 rounded-[12px] border-2 border-da-line bg-da-inset p-2.5 lg:mt-auto lg:flex`}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-da-ink bg-da-yellow font-display text-[13px] font-extrabold text-da-ink">{initials(admin.name || 'Admin')}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-body text-sm font-bold">{admin.name || 'Admin'}</span>
          <span className="block truncate font-mono text-[10px] text-da-dim">{admin.email}</span>
        </span>
        <button type="button" onClick={logout} className="cursor-pointer font-body text-xs font-bold text-da-pink hover:underline">Keluar</button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-da-bg font-body text-da-text lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="flex flex-col border-b-2 border-da-line bg-da-panel px-5 py-4 lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r-2 lg:py-6">
        {sidebar}
      </aside>
      <main className="min-w-0 px-4 py-8 lg:px-10 lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}

export function AdminTitle({ crumb, title, action }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="font-mono text-xs text-da-cyan">// admin / {crumb}</p>
        <h1 className="font-display text-[32px] font-extrabold leading-tight">{title}</h1>
      </div>
      {action}
    </div>
  );
}

/* ================= Modal & dialog ================= */

export function Modal({ title, eyebrow, onClose, children, width = 820 }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0a0c1a]/70 p-4 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="modal-title" className="da-pop-in w-full" style={{ maxWidth: width }}>
        <Panel className="flex flex-col gap-5 rounded-[20px] p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              {eyebrow && <p className="font-mono text-xs text-da-cyan">// {eyebrow}</p>}
              <h2 id="modal-title" className="font-display text-2xl font-extrabold">{title}</h2>
            </div>
            <button type="button" onClick={onClose} className="cursor-pointer font-display text-2xl font-extrabold text-da-muted hover:text-da-text" aria-label="Tutup">×</button>
          </div>
          {children}
        </Panel>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Hapus', onCancel, onConfirm, busy, error }) {
  return (
    <Modal title={title} onClose={onCancel} width={440}>
      <p className="font-body text-sm text-da-muted">{message}</p>
      {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>Batal</Button>
        <Button variant="danger" className="border-da-pink" onClick={onConfirm} disabled={busy}>{busy ? 'Menghapus...' : confirmLabel}</Button>
      </div>
    </Modal>
  );
}

/* ================= Form & tabel ================= */

export function FieldLabel({ children, hint }) {
  return (
    <span className="mb-2 flex items-center gap-2 font-body text-sm font-bold text-da-text">
      {children}{hint && <span className="font-mono text-[10px] font-normal text-da-dim">{hint}</span>}
    </span>
  );
}

export const inputClass = 'w-full rounded-[12px] border-2 border-da-line bg-da-inset px-3.5 py-3 font-body text-sm text-da-text outline-none placeholder:text-da-faint focus:border-da-cyan';

// Pilihan bersebelahan (Rarity, Tipe efek, Kategori)
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="flex gap-1 rounded-[12px] border-2 border-da-line bg-da-inset p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className="flex-1 cursor-pointer rounded-[9px] px-2 py-2 font-display text-sm font-bold transition-colors"
            style={active ? { background: o.color || COLORS.cyan, color: COLORS.ink } : { color: o.color || COLORS.muted }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="flex w-full items-center gap-2 rounded-[12px] border-2 border-da-line bg-da-inset px-3 focus-within:border-da-cyan sm:w-[280px]">
      <span className="font-mono text-sm text-da-cyan" aria-hidden>/</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-11 min-w-0 flex-1 bg-transparent font-mono text-sm outline-none placeholder:text-da-faint" />
    </label>
  );
}

export function FilterChip({ active, onClick, children, dot }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex cursor-pointer items-center gap-1.5 rounded-[10px] border-2 px-3.5 py-2 font-display text-sm font-bold ${active ? 'border-da-ink bg-da-cyan text-da-ink shadow-pop-sm' : 'border-da-line bg-da-panel-2 text-da-text hover:border-da-cyan'}`}
    >
      {dot && <span className="size-2 rounded-full" style={{ background: dot }} aria-hidden />}
      {children}
    </button>
  );
}

export function Pagination({ meta, onPage, noun }) {
  if (!meta || !meta.total) return null;
  const pages = Array.from({ length: meta.last_page }, (_, i) => i + 1);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-3 font-mono text-[11px] text-da-dim">
      <span>menampilkan {meta.from}–{meta.to} dari {meta.total} {noun}</span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onPage(meta.current_page - 1)} disabled={meta.current_page <= 1} className="cursor-pointer px-2 py-1 text-sm disabled:opacity-30" aria-label="Sebelumnya">‹</button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPage(p)}
            aria-current={p === meta.current_page ? 'page' : undefined}
            className={`min-w-7 cursor-pointer rounded-[6px] px-1.5 py-1 ${p === meta.current_page ? 'bg-da-cyan font-bold text-da-ink' : 'text-da-muted hover:text-da-text'}`}
          >
            {p}
          </button>
        ))}
        <button type="button" onClick={() => onPage(meta.current_page + 1)} disabled={meta.current_page >= meta.last_page} className="cursor-pointer px-2 py-1 text-sm disabled:opacity-30" aria-label="Berikutnya">›</button>
      </div>
    </div>
  );
}

export function RowButtons({ onEdit, onDelete }) {
  return (
    <span className="flex gap-2">
      <button type="button" onClick={onEdit} className="cursor-pointer rounded-[7px] border-2 border-da-line bg-da-panel-2 px-2.5 py-1 font-body text-xs font-bold text-da-cyan hover:border-da-cyan">Edit</button>
      <button type="button" onClick={onDelete} className="cursor-pointer rounded-[7px] border-2 border-da-line bg-da-panel-2 px-2.5 py-1 font-body text-xs font-bold text-da-pink hover:border-da-pink">Hapus</button>
    </span>
  );
}

// Ambil daftar (kartu/soal) dengan filter + halaman; ulangi saat filter berubah.
export function useAdminList(path, params) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)).toString();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const payload = await adminRequest(`${path}?${query}`);
        if (!alive) return;
        setRows(payload.data || []);
        setMeta(payload);
        setError('');
      } catch (err) {
        if (alive) setError(err.message);
      } finally {
        if (alive) setLoading(false);
      }
    }, 250); // tunggu sebentar saat mengetik di kolom cari
    return () => { alive = false; clearTimeout(t); };
  }, [path, query, reloadKey]);

  return { rows, meta, loading, error, reload: () => setReloadKey((k) => k + 1) };
}
