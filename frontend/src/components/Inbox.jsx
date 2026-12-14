import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useGame } from '../context/GameContext';
import { playSfx } from './BackgroundMusic';
import { Button, Panel, Tag } from './ui';
import { COLORS } from './ui/theme';

// Inbox pemain: pesan & hadiah koin dari admin.
// - InboxButton: tombol ✉ di navbar + angka pesan yang belum dibaca.
// - InboxModal : daftar pesan, buka pesan, klaim koin.
// Data disimpan di "store" kecil di file ini supaya tombol dan modal memakai data yang sama.

const POLL_MS = 60000; // cek pesan baru tiap 1 menit

/* ================= Store bersama ================= */

let snapshot = { inbox: null, open: false };
const listeners = new Set();
const emit = (patch) => { snapshot = { ...snapshot, ...patch }; listeners.forEach((l) => l()); };

export const inboxStore = {
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
  get: () => snapshot,
  open: () => emit({ open: true }),
  close: () => emit({ open: false }),
  setInbox: (inbox) => emit({ inbox }),
};

export function useInbox() {
  const { apiRequest } = useGame();
  const state = useSyncExternalStore(inboxStore.subscribe, inboxStore.get);
  const refresh = async () => {
    const payload = await apiRequest('/inbox');
    inboxStore.setInbox(payload?.data ?? null);
    return payload?.data ?? null;
  };
  return { ...state, refresh };
}

function timeAgo(value) {
  if (!value) return '';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} mnt lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 172800) return 'kemarin';
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

const formatDateTime = (value) => new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/* ================= Tombol navbar ================= */

export function InboxButton() {
  const { inbox, refresh } = useInbox();

  // ambil saat navbar muncul, lalu cek berkala selama tab terbuka
  useEffect(() => {
    refresh().catch(() => {});
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh().catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unread = inbox?.unread_count ?? 0;

  return (
    <button
      type="button"
      onClick={inboxStore.open}
      className="relative flex h-10 cursor-pointer items-center gap-1.5 rounded-[12px] border-2 border-da-line bg-da-inset px-2.5 sm:px-3 font-display text-sm font-bold text-da-text hover:border-da-cyan"
      aria-label={unread ? `Inbox, ${unread} pesan belum dibaca` : 'Inbox'}
    >
      <span aria-hidden>✉</span>
      <span className="hidden md:inline">Inbox</span>
      {unread > 0 && (
        <span className="da-pulse-ring absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full border-2 border-da-ink bg-da-cyan font-mono text-[10px] font-bold text-da-ink">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </button>
  );
}

/* ================= Modal ================= */

function GoldPill({ gold, faded }) {
  return (
    <span className={`flex items-center gap-1.5 font-display text-base font-extrabold ${faded ? 'text-da-dim' : 'text-da-yellow'}`}>
      <span className="size-3.5 rounded-full border-2 border-da-ink" style={{ background: faded ? COLORS.faint : COLORS.yellow }} aria-hidden />
      {gold.toLocaleString('id-ID')}
    </span>
  );
}

function MessageRow({ message, expanded, onToggle, onClaim, busy }) {
  const hasGold = message.gold > 0;

  return (
    <div
      className="rounded-[14px] border-2 bg-da-inset transition-colors"
      style={{ borderColor: message.claimable ? COLORS.yellow : expanded ? COLORS.cyan : COLORS.line }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left"
      >
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border-2 border-da-ink text-lg"
          style={{ background: hasGold ? COLORS.yellow : COLORS.panel2 }}
          aria-hidden
        >
          {hasGold ? '🪙' : '📢'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            {!message.is_read && <span className="size-2 shrink-0 rounded-full bg-da-cyan" aria-label="belum dibaca" />}
            <span className={`truncate font-body text-[15px] ${message.is_read ? 'font-semibold text-da-muted' : 'font-extrabold text-da-text'}`}>{message.title}</span>
          </span>
          <span className="block font-mono text-[11px] text-da-dim">dari {message.sender} · {timeAgo(message.sent_at)}</span>
        </span>
        {hasGold && <GoldPill gold={message.gold} faded={!message.claimable} />}
      </button>

      {expanded && (
        <div className="flex flex-col gap-3 border-t-2 border-da-line px-3.5 py-3">
          {message.body
            ? <p className="whitespace-pre-line font-body text-sm text-da-text">{message.body}</p>
            : <p className="font-body text-sm italic text-da-dim">Tidak ada isi pesan.</p>}
          {hasGold && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-da-dim">
                {message.expires_at ? `berlaku sampai ${formatDateTime(message.expires_at)}` : 'tanpa batas waktu'}
              </span>
              {message.claimable && (
                <Button variant="cta" size="sm" onClick={() => onClaim(message.id)} disabled={busy}>
                  {busy ? 'Mengklaim...' : `Klaim ${message.gold.toLocaleString('id-ID')} gold`}
                </Button>
              )}
              {message.is_claimed && <Tag color={COLORS.green}>✓ sudah diklaim</Tag>}
              {!message.is_claimed && message.is_expired && <Tag color={COLORS.faint} textColor={COLORS.text}>kedaluwarsa</Tag>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function InboxModal() {
  const { apiRequest, refreshUser } = useGame();
  const { inbox, open, refresh } = useInbox();
  const [expandedId, setExpandedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reward, setReward] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    setExpandedId(null);
    setReward(null);
    setError('');
    refresh().catch((err) => setError(err.message));
    const onKey = (e) => { if (e.key === 'Escape') inboxStore.close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const toggle = (message) => {
    const opening = expandedId !== message.id;
    setExpandedId(opening ? message.id : null);
    if (opening && !message.is_read) {
      apiRequest(`/inbox/${message.id}/read`, { method: 'POST' }).then(() => refresh()).catch(() => {});
    }
  };

  const claim = async (path) => {
    setBusy(true);
    setError('');
    try {
      const payload = await apiRequest(path, { method: 'POST' });
      setReward(payload.data.gold_received);
      playSfx('coin');
      refreshUser?.().catch(() => {});
    } catch (err) {
      setError(err.message);
    } finally {
      await refresh().catch(() => {});
      setBusy(false);
    }
  };

  const messages = inbox?.messages ?? [];
  const claimable = inbox?.claimable_count ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0a0c1a]/75 p-4 sm:items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) inboxStore.close(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="inbox-title" className="da-pop-in w-full max-w-[620px]">
        <Panel className="flex flex-col gap-5 rounded-[22px] p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-da-cyan">// inbox</p>
              <h2 id="inbox-title" className="font-display text-3xl font-extrabold">Kotak Pesan</h2>
              <p className="font-body text-sm text-da-muted">Pesan dan hadiah dari admin DevArena.</p>
            </div>
            <button type="button" onClick={inboxStore.close} className="cursor-pointer font-display text-2xl font-extrabold text-da-muted hover:text-da-text" aria-label="Tutup">×</button>
          </div>

          {reward !== null && (
            <div className="da-pop-in flex items-center justify-between gap-3 rounded-[14px] border-3 border-da-ink bg-da-yellow px-4 py-3 shadow-pop">
              <span className="font-display text-xl font-extrabold text-[#1a1300]">+{reward.toLocaleString('id-ID')} Gold masuk!</span>
              <button type="button" onClick={() => setReward(null)} className="cursor-pointer font-display text-lg font-extrabold text-[#1a1300]" aria-label="Tutup notifikasi">×</button>
            </div>
          )}

          {!inbox ? (
            <p className="py-10 text-center font-mono text-sm text-da-cyan">memuat pesan...</p>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <span className="text-4xl" aria-hidden>📭</span>
              <p className="font-body text-sm text-da-muted">Belum ada pesan. Hadiah event dari admin akan muncul di sini.</p>
            </div>
          ) : (
            <div className="flex max-h-[55vh] flex-col gap-2.5 overflow-y-auto pr-1">
              {messages.map((m) => (
                <MessageRow
                  key={m.id}
                  message={m}
                  expanded={expandedId === m.id}
                  onToggle={() => toggle(m)}
                  onClaim={(id) => claim(`/inbox/${id}/claim`)}
                  busy={busy}
                />
              ))}
            </div>
          )}

          {messages.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] text-da-dim">
                {inbox.unread_count} belum dibaca · {claimable} hadiah bisa diklaim
              </span>
              {claimable > 1 && (
                <Button variant="cta" onClick={() => claim('/inbox/claim-all')} disabled={busy}>
                  {busy ? 'Mengklaim...' : `Klaim semua (${claimable})`}
                </Button>
              )}
            </div>
          )}

          {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}
        </Panel>
      </div>
    </div>
  );
}
