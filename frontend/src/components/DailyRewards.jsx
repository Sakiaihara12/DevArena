import React, { useEffect, useSyncExternalStore, useState } from 'react';
import { useGame } from '../context/GameContext';
import { playSfx } from './BackgroundMusic';
import { Button, GameCard, Panel, Tag } from './ui';
import { COLORS } from './ui/theme';

// Hadiah login harian (Senin–Minggu, WIB).
// - DailyButton: tombol "Hadiah" di navbar + angka hadiah yang belum diklaim.
// - DailyModal: pop-up 7 hari. Dibuka dari tombol navbar, atau otomatis dari Dashboard.
// Status disimpan di "store" kecil di file ini supaya navbar dan Dashboard memakai data yang sama.

const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const SHOWN_KEY = 'devarena_daily_shown';

/* ================= Store bersama ================= */

let snapshot = { status: null, open: false };
const listeners = new Set();
const emit = (patch) => { snapshot = { ...snapshot, ...patch }; listeners.forEach((l) => l()); };

export const dailyStore = {
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
  get: () => snapshot,
  open: () => emit({ open: true }),
  close: () => emit({ open: false }),
  setStatus: (status) => emit({ status }),
};

export function useDaily() {
  const { apiRequest } = useGame();
  const state = useSyncExternalStore(dailyStore.subscribe, dailyStore.get);
  const refresh = async () => {
    const payload = await apiRequest('/daily');
    dailyStore.setStatus(payload?.data ?? null);
    return payload?.data ?? null;
  };
  return { ...state, refresh };
}

/** Dipanggil Dashboard: buka pop-up otomatis sekali per hari kalau ada hadiah yang belum diklaim. */
export function useDailyAutoOpen() {
  const { refresh } = useDaily();
  useEffect(() => {
    refresh().then((status) => {
      if (!status?.claimable_count) return;
      const key = `${status.week_start}-${status.today}`;
      try {
        if (sessionStorage.getItem(SHOWN_KEY) === key) return;
        sessionStorage.setItem(SHOWN_KEY, key);
      } catch { /* abaikan */ }
      dailyStore.open();
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/* ================= Tombol navbar ================= */

export function DailyButton() {
  const { status, refresh } = useDaily();
  // ambil status sekali saat navbar pertama kali muncul
  useEffect(() => { if (!dailyStore.get().status) refresh().catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const count = status?.claimable_count ?? 0;

  return (
    <button
      type="button"
      onClick={dailyStore.open}
      className="relative flex h-10 cursor-pointer items-center gap-1.5 rounded-[12px] border-2 border-da-line bg-da-inset px-2.5 sm:px-3 font-display text-sm font-bold text-da-text hover:border-da-yellow"
      aria-label={count ? `Hadiah harian, ${count} belum diklaim` : 'Hadiah harian'}
    >
      <span aria-hidden>🎁</span>
      <span className="hidden md:inline">Hadiah</span>
      {count > 0 && (
        <span className="da-pulse-ring absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full border-2 border-da-ink bg-da-pink font-mono text-[10px] font-bold text-da-ink">
          {count}
        </span>
      )}
    </button>
  );
}

/* ================= Pop-up ================= */

function RewardLabel({ reward }) {
  return (
    <div className="flex flex-col items-center gap-1">
      {reward.gold > 0 && (
        <span className="flex items-center gap-1 font-display text-lg font-extrabold text-da-yellow">
          <span className="size-3.5 rounded-full border-2 border-da-ink bg-da-yellow" aria-hidden />{reward.gold}
        </span>
      )}
      {reward.card && (
        <span className="font-mono text-[11px] font-bold text-da-cyan">
          + kartu acak{reward.card_min_rarity >= 4 ? ` ${reward.card_min_rarity}★+` : ''}
        </span>
      )}
    </div>
  );
}

function DayTile({ day, isToday, onClaim, busy }) {
  const big = day.day === 7;
  const state = day.claimed ? 'claimed' : day.claimable ? 'claimable' : 'locked';

  const style = {
    claimed: { borderColor: COLORS.line, background: COLORS.inset, opacity: 0.75 },
    claimable: { borderColor: COLORS.yellow, background: '#2e2a17', boxShadow: `0 0 18px ${COLORS.yellow}55, 0 5px 0 0 ${COLORS.ink}` },
    locked: { borderColor: COLORS.line, background: COLORS.panel2, opacity: 0.55 },
  }[state];

  return (
    <div
      className={`relative flex flex-col items-center justify-between gap-2 rounded-[14px] border-3 p-3 text-center ${big ? 'col-span-2 sm:col-span-3' : ''}`}
      style={style}
    >
      <div className="flex w-full items-center justify-between">
        <span className="font-mono text-[10px] font-bold text-da-dim">HARI {day.day}</span>
        <span className="font-mono text-[10px] text-da-faint">{DAY_NAMES[day.day - 1]}</span>
      </div>

      {state === 'claimed' && day.received?.card ? (
        <span className="font-body text-xs text-da-muted">
          {day.received.gold > 0 && <b className="text-da-yellow">{day.received.gold} gold · </b>}
          {day.received.card.name} ({day.received.card.rarity}★)
        </span>
      ) : (
        <RewardLabel reward={day.reward} />
      )}

      {state === 'claimed' && <Tag color={COLORS.green} className="text-[10px]">✓ diklaim</Tag>}
      {state === 'locked' && <span className="font-mono text-[10px] text-da-faint">🔒 terkunci</span>}
      {state === 'claimable' && (
        <Button variant="cta" size="sm" onClick={() => onClaim(day.day)} disabled={busy}>
          {isToday ? 'Klaim' : 'Klaim susulan'}
        </Button>
      )}
    </div>
  );
}

function ClaimResult({ result, onDone }) {
  const gold = result.claimed.reduce((sum, c) => sum + (c.gold || 0), 0);
  const cards = result.claimed.map((c) => c.card).filter(Boolean);

  return (
    <div className="da-pop-in flex flex-col items-center gap-4 py-2 text-center">
      <p className="font-display text-3xl font-extrabold text-da-yellow" style={{ textShadow: `0 4px 0 ${COLORS.ink}` }}>Hadiah didapat!</p>
      {gold > 0 && (
        <div className="flex rotate-2 items-center gap-3 rounded-[16px] border-3 border-da-ink bg-da-yellow px-5 py-2.5 shadow-pop">
          <span className="size-7 rounded-full border-3 border-da-ink" style={{ background: 'radial-gradient(circle at 35% 35%, #fff9 0 18%, #f5b700 20%)' }} aria-hidden />
          <span className="font-display text-2xl font-extrabold text-[#1a1300]">+{gold} Gold</span>
        </div>
      )}
      {cards.length > 0 && (
        <div className="flex flex-wrap justify-center gap-4">
          {cards.map((card, i) => (
            <div key={i} className="da-pop-in relative" style={{ animationDelay: `${i * 120}ms` }}>
              <GameCard card={{ ...card, level: 1 }} size="xs" />
              {card.is_new && <span className="absolute -right-3 -top-3 rotate-6"><Tag color={COLORS.pink} outlined className="text-[10px]">KARTU BARU!</Tag></span>}
            </div>
          ))}
        </div>
      )}
      {cards.some((c) => !c.is_new) && <p className="font-mono text-[11px] text-da-dim">kartu yang sudah dimiliki jadi duplikat (bahan upgrade)</p>}
      <Button onClick={onDone}>Lanjut</Button>
    </div>
  );
}

export function DailyModal() {
  const { apiRequest, refreshUser, refreshInventory } = useGame();
  const { status, open, refresh } = useDaily();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    setResult(null);
    setError('');
    refresh().catch((err) => setError(err.message));
    const onKey = (e) => { if (e.key === 'Escape') dailyStore.close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const claim = async (path) => {
    setBusy(true);
    setError('');
    try {
      const payload = await apiRequest(path, { method: 'POST' });
      dailyStore.setStatus(payload.data.status);
      setResult(payload.data);
      playSfx('coin');
      refreshUser?.().catch(() => {});
      if (payload.data.claimed.some((c) => c.card)) refreshInventory?.().catch(() => {});
    } catch (err) {
      setError(err.message);
      refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const count = status?.claimable_count ?? 0;
  const resetsAt = status?.resets_at ? new Date(status.resets_at) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0a0c1a]/75 p-4 sm:items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) dailyStore.close(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="daily-title" className="da-pop-in w-full max-w-[720px]">
        <Panel className="flex flex-col gap-5 rounded-[22px] p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-da-cyan">// daily login</p>
              <h2 id="daily-title" className="font-display text-3xl font-extrabold">Hadiah Login Mingguan</h2>
              <p className="font-body text-sm text-da-muted">
                Hari yang terlewat masih bisa diklaim sampai minggu ini berakhir
                {resetsAt && <> · reset {resetsAt.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })} 00:00 WIB</>}.
              </p>
            </div>
            <button type="button" onClick={dailyStore.close} className="cursor-pointer font-display text-2xl font-extrabold text-da-muted hover:text-da-text" aria-label="Tutup">×</button>
          </div>

          {result ? (
            <ClaimResult result={result} onDone={() => setResult(null)} />
          ) : !status ? (
            <p className="py-10 text-center font-mono text-sm text-da-cyan">memuat hadiah...</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {status.days.map((day) => (
                  <DayTile key={day.day} day={day} isToday={day.day === status.today} busy={busy} onClaim={(d) => claim(`/daily/${d}/claim`)} />
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-mono text-[11px] text-da-dim">kartu acak memakai peluang gacha · tidak mengubah pity</p>
                {count > 1 ? (
                  <Button variant="cta" onClick={() => claim('/daily/claim-all')} disabled={busy}>
                    {busy ? 'Mengklaim...' : `Klaim semua (${count})`}
                  </Button>
                ) : count === 0 ? (
                  <span className="font-body text-sm text-da-green">Semua hadiah yang terbuka sudah diklaim. Sampai besok!</span>
                ) : null}
              </div>
            </>
          )}

          {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}
        </Panel>
      </div>
    </div>
  );
}