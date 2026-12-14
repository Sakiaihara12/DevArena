import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, CardBack, GameCard, Panel, Tag } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { playSfx } from '../components/BackgroundMusic';
import { COLORS, RARITY } from '../components/ui/theme';

// Gacha v2: peluang, banner summon, pity, pull terakhir, dan animasi buka kartu.

const RECENT_KEY = 'devarena_recent_pulls';
const RARITY_NAME = { 5: 'Legendary', 4: 'Epic', 3: 'Common' };

const GACHA_CSS = `
.gc-flip { perspective: 900px; }
.gc-flip-inner { position: relative; transition: transform .6s cubic-bezier(.3,1.3,.5,1); transform-style: preserve-3d; }
.gc-flip-inner.is-open { transform: rotateY(180deg); }
.gc-face { backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.gc-back-face { position: absolute; inset: 0; transform: rotateY(180deg); }
@keyframes gc-spin { to { transform: translate(-50%, -50%) rotate(360deg); } }
.gc-rays { animation: gc-spin 40s linear infinite; }
@keyframes gc-shake { 0%,100% { transform: rotate(0); } 25% { transform: rotate(-3deg); } 75% { transform: rotate(3deg); } }
.gc-charge { animation: gc-shake .18s linear infinite; }
@media (prefers-reduced-motion: reduce) { .gc-flip-inner { transition: none; } .gc-rays, .gc-charge { animation: none; } }
`;

const rays = (color) => ({
  background: `repeating-conic-gradient(from 0deg, ${color} 0deg 8deg, transparent 8deg 18deg)`,
  maskImage: 'radial-gradient(circle, #000 0 30%, transparent 68%)',
  WebkitMaskImage: 'radial-gradient(circle, #000 0 30%, transparent 68%)',
});

const timeAgo = (ts) => {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'baru saja';
  if (s < 3600) return `${Math.floor(s / 60)} mnt lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return 'kemarin';
};

function loadRecent() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
}

/* ===== Kartu yang bisa dibalik (punggung → isi) ===== */
function FlipCard({ card, open, size = 'sm', delay = 0, onClick }) {
  const glow = card.rarity >= 4 ? `0 0 ${card.rarity === 5 ? 44 : 26}px ${RARITY[card.rarity].color}99` : 'none';
  return (
    <button type="button" className="gc-flip relative cursor-pointer" onClick={onClick} aria-label={open ? card.name : 'Buka kartu'}>
      <div className={`gc-flip-inner ${open ? 'is-open' : ''}`} style={{ transitionDelay: `${delay}ms` }}>
        <div className="gc-face"><CardBack size={size} /></div>
        <div className="gc-face gc-back-face">
          <GameCard card={{ ...card, level: 1 }} size={size} style={{ boxShadow: `${glow}, 0 0.6em 0 0 ${COLORS.ink}` }} />
          {card.is_new && (
            <span className="absolute -right-3 -top-3 rotate-6"><Tag color={COLORS.pink} outlined className="text-[10px]">KARTU BARU!</Tag></span>
          )}
        </div>
      </div>
    </button>
  );
}

/* ===== Layar hasil summon ===== */
function SummonResult({ results, onClose, onAgain, onInventory, canAgain }) {
  const [opened, setOpened] = useState(0);
  const best = results.reduce((a, c) => (c.rarity > a.rarity ? c : a), results[0]);
  const allOpen = opened >= results.length;
  const single = results.length === 1;
  const legendary = allOpen && best.rarity === 5;
  const epic = allOpen && best.rarity === 4;

  // bunyi tiap kartu terbuka sesuai bintangnya; kalau animasi dilewati, bunyikan kartu terbaik saja
  const soundedUpTo = React.useRef(0);
  useEffect(() => {
    const from = soundedUpTo.current;
    if (opened <= from) return;
    soundedUpTo.current = opened;
    const fresh = results.slice(from, opened);
    const top = fresh.reduce((a, c) => (c.rarity > a.rarity ? c : a), fresh[0]);
    playSfx(`card-${Math.min(5, Math.max(3, top.rarity))}`);
  }, [opened, results]);

  // buka otomatis satu per satu
  useEffect(() => {
    if (allOpen) return undefined;
    const t = setTimeout(() => setOpened((n) => n + 1), opened === 0 ? 350 : single ? 0 : 220);
    return () => clearTimeout(t);
  }, [opened, allOpen, single]);

  const title = legendary ? 'LEGENDARY!' : epic ? 'EPIC!' : single ? 'Kartu didapat!' : `${results.length} kartu didapat!`;
  const titleColor = legendary ? COLORS.yellow : epic ? '#c084fc' : COLORS.text;
  const newCount = results.filter((r) => r.is_new).length;

  return (
    <div className="fixed inset-0 z-50 flex overflow-y-auto bg-[#0a0c1a]/85 p-4">
      <div aria-hidden className="gc-rays pointer-events-none fixed left-1/2 top-1/2 size-[1100px]" style={{ transform: 'translate(-50%, -50%)', ...rays(legendary ? 'rgba(255,210,63,0.16)' : epic ? 'rgba(168,85,247,0.14)' : 'rgba(34,211,238,0.07)') }} />
      <div role="dialog" aria-modal="true" aria-labelledby="summon-title" className="relative m-auto flex w-full max-w-[1000px] flex-col items-center gap-5 py-6 text-center">
        <h2 id="summon-title" className="da-pop-in font-display text-5xl font-extrabold sm:text-6xl" style={{ color: titleColor, textShadow: `0 6px 0 ${COLORS.ink}` }} key={title}>
          {title}
        </h2>
        <p className="font-body text-base font-bold text-da-text">
          {legendary ? 'kamu mendapat kartu 5★' : allOpen ? `${newCount} kartu baru · ${results.length - newCount} duplikat jadi bahan upgrade` : 'membuka kartu...'}
        </p>

        <div className={single ? 'py-4' : 'grid grid-cols-2 gap-x-4 gap-y-6 py-2 sm:grid-cols-5'}>
          {results.map((card, i) => (
            <FlipCard key={i} card={card} open={i < opened} size={single ? 'md' : 'xs'} onClick={() => setOpened((n) => Math.max(n, i + 1))} />
          ))}
        </div>

        {allOpen && (
          <div className="da-pop-in flex flex-col items-center gap-4">
            <div className="rounded-[14px] border-2 border-da-line bg-da-panel px-5 py-3">
              <p className="font-body text-sm font-bold text-da-text">Masuk ke inventory{best.rarity === 5 ? ' · pity direset ke 0' : ''}</p>
              <p className="font-mono text-[11px] text-da-dim">dapat kartu yang sama lagi = jadi bahan upgrade</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="ghost" size="lg" className="text-base" onClick={onInventory}>Lihat Inventory</Button>
              <Button variant="cta" size="lg" className="text-base" onClick={onAgain} disabled={!canAgain}>Summon lagi</Button>
              <Button variant="ghost" size="lg" className="text-base" onClick={onClose}>Tutup</Button>
            </div>
          </div>
        )}
        {!allOpen && (
          <button type="button" onClick={() => setOpened(results.length)} className="cursor-pointer font-mono text-xs text-da-muted hover:text-da-cyan">lewati animasi →</button>
        )}
      </div>
    </div>
  );
}

/* ===== Halaman ===== */
export default function GachaPage() {
  const navigate = useNavigate();
  const { user, apiRequest, refreshUser, refreshInventory } = useGame();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [charging, setCharging] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const [lastCount, setLastCount] = useState(1);
  const [recent, setRecent] = useState(loadRecent);

  const loadInfo = useCallback(async () => {
    const payload = await apiRequest('/gacha');
    setInfo(payload?.data ?? null);
  }, [apiRequest]);

  useEffect(() => { loadInfo().catch((err) => setError(err.message)); }, [loadInfo]);

  const gold = info?.gold ?? user?.gold ?? 0;
  const cost1 = info?.cost?.[1] ?? 100;
  const cost10 = info?.cost?.[10] ?? 900;
  const isFree = Boolean(info?.is_free); // akun admin: pull tanpa gold
  const pity = info?.pity_counter ?? 0;
  const pityLimit = info?.pity_limit ?? 50;
  const rate5 = info?.rates?.[5] ?? 2;
  const rate4 = info?.rates?.[4] ?? 13;

  const summon = async (count) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setLastCount(count);
    setResults(null);
    setCharging(true);
    playSfx('gacha-pull');
    try {
      const [payload] = await Promise.all([
        apiRequest('/gacha/pull', { method: 'POST', body: { count } }),
        new Promise((r) => setTimeout(r, 650)), // jeda kecil supaya terasa "mengocok"
      ]);
      const data = payload?.data ?? {};
      const pulled = data.results || [];
      setInfo((old) => ({ ...old, gold: data.gold, pity_counter: data.pity_counter, pulls_until_pity: data.pulls_until_pity }));
      setResults(pulled);

      const stamped = pulled.map((c) => ({ ...c, at: Date.now() }));
      setRecent((old) => {
        const next = [...stamped.reverse(), ...old].slice(0, 12);
        try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* abaikan */ }
        return next;
      });
      refreshUser?.().catch(() => {});
      refreshInventory?.().catch(() => {});
    } catch (err) {
      setError(err.message);
    } finally {
      setCharging(false);
      setBusy(false);
    }
  };

  // 3 kartu yang dipajang di banner: kartu terbaik dari pull terakhir, atau punggung kartu
  const showcase = [...recent].sort((a, b) => b.rarity - a.rarity).slice(0, 3);
  const fan = [showcase[1], showcase[0], showcase[2]]; // kiri, tengah (terbaik), kanan

  return (
    <ArenaBackground>
      <style>{GACHA_CSS}</style>
      <NavbarV2 />
      <main className="mx-auto grid grid-cols-1 max-w-[1440px] items-start gap-6 px-4 py-8 lg:grid-cols-[256px_minmax(0,1fr)_256px] lg:px-20 lg:py-10">
        {/* ===== Kiri ===== */}
        <aside className="order-2 flex flex-col gap-5 lg:order-1">
          <Panel className="flex flex-col gap-3 rounded-[16px] p-5">
            <h2 className="font-display text-base font-extrabold">Peluang drop</h2>
            {[[5, rate5], [4, rate4], [3, 100 - rate5 - rate4]].map(([r, pct]) => (
              <div key={r} className="flex items-center gap-3">
                <Tag color={RARITY[r].color} outlined className="w-9 justify-center text-[10px]">{r}★</Tag>
                <span className="flex-1 font-body text-sm font-bold text-da-text">{RARITY_NAME[r]}</span>
                <span className="font-mono text-sm font-bold" style={{ color: RARITY[r].color }}>{pct}%</span>
              </div>
            ))}
            <p className="font-mono text-[11px] text-da-dim">Jaminan ★5 tiap {pityLimit} pull</p>
          </Panel>
          <Panel className="flex flex-col gap-2.5 rounded-[16px] p-5">
            <h2 className="font-display text-base font-extrabold">Cara kerja</h2>
            {[
              isFree ? 'Akun admin: pull tidak memakai gold.' : 'Tiap pull memakai gold.',
              'Pity naik +1 setiap pull.',
              `Pity ${pityLimit} = pasti dapat kartu ★5, lalu pity reset.`,
              'Kartu duplikat bisa dipakai untuk upgrade.',
            ].map((t, i) => (
              <p key={t} className="flex gap-2 font-body text-[13px] text-da-muted">
                <span className="font-mono font-bold text-da-cyan">0{i + 1}</span>{t}
              </p>
            ))}
          </Panel>
        </aside>

        {/* ===== Tengah ===== */}
        <section className="order-1 flex flex-col gap-5 lg:order-2">
          <div className="relative overflow-hidden rounded-[22px] border-3 border-da-ink shadow-pop-lg" style={{ background: 'linear-gradient(160deg, #2b1f5c 0%, #1a1e3a 55%, #141833 100%)' }}>
            <div aria-hidden className="gc-rays pointer-events-none absolute left-1/2 top-[55%] size-[900px]" style={{ transform: 'translate(-50%, -50%)', ...rays('rgba(255,210,63,0.06)') }} />
            <div className="relative flex flex-col gap-4 p-5 sm:p-7">
              <span className="-rotate-2 self-start"><Tag color={COLORS.yellow} outlined>{isFree ? 'GACHA · gratis (admin)' : 'GACHA · pakai gold'}</Tag></span>
              <div>
                <h1 className="font-display text-4xl font-extrabold text-da-text sm:text-5xl" style={{ textShadow: `0 5px 0 ${COLORS.ink}` }}>Summon Kartu</h1>
                <p className="font-mono text-sm text-da-muted">&gt; rand(seed)_</p>
              </div>

              <div className={`relative flex h-[300px] items-center justify-center ${charging ? 'gc-charge' : ''}`}>
                {fan.map((card, i) => {
                  const style = {
                    transform: i === 1 ? 'translateY(-8px)' : `translateX(${i === 0 ? -150 : 150}px) rotate(${i === 0 ? -10 : 10}deg) scale(.9)`,
                    zIndex: i === 1 ? 2 : 1,
                    filter: card && i === 1 && card.rarity === 5 ? 'drop-shadow(0 0 30px rgba(245,183,0,.55))' : undefined,
                  };
                  return (
                    <div key={card ? `${card.name}-${i}` : `back-${i}`} className="absolute" style={style}>
                      {card ? <GameCard card={{ ...card, level: 1 }} size={i === 1 ? 'md' : 'sm'} /> : <CardBack size={i === 1 ? 'md' : 'sm'} />}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2.5 rounded-[14px] border-2 border-da-ink bg-da-inset px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-base font-extrabold text-da-text">Pity {pity} / {pityLimit}</span>
                  <span className="font-mono text-xs text-da-yellow">{pityLimit - pity} pull lagi → dijamin ★5</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-da-panel-2">
                  <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(pity / pityLimit) * 100}%`, background: 'linear-gradient(90deg, #a855f7, #ffd23f)' }} />
                </div>
              </div>
            </div>
          </div>

          {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 font-body text-sm text-da-pink">{error}</p>}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[[1, cost1], [10, cost10]].map(([count, cost]) => {
              const enough = gold >= cost;
              const ten = count === 10;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => summon(count)}
                  disabled={busy || !enough}
                  data-sfx="off"
                  className={[
                    'flex min-h-[64px] cursor-pointer items-center justify-center gap-4 rounded-[16px] border-3 border-da-ink px-5 shadow-pop transition-transform hover:brightness-105 active:translate-y-[4px] active:shadow-[0_2px_0_0_#0a0c1a] disabled:cursor-not-allowed disabled:opacity-50',
                    ten ? 'bg-da-yellow text-[#1a1300]' : 'bg-da-panel-2 text-da-text',
                  ].join(' ')}
                >
                  <span className="font-display text-2xl font-extrabold">Summon ×{count}</span>
                  <span className="flex items-center gap-1.5 rounded-full bg-da-ink px-3 py-1 font-mono text-sm font-bold text-da-text">
                    {isFree ? 'Gratis' : <><span className="size-3.5 rounded-full bg-da-yellow" aria-hidden />{cost.toLocaleString('id-ID')}</>}
                  </span>
                </button>
              );
            })}
          </div>
          {gold < cost1 && <p className="text-center font-body text-sm text-da-muted">Gold kurang. Menangkan match untuk dapat gold!</p>}
        </section>

        {/* ===== Kanan ===== */}
        <aside className="order-3">
          <Panel className="flex flex-col gap-3 rounded-[16px] p-4 lg:min-h-[560px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold">Pull terakhir</h2>
              <span className="font-mono text-[10px] text-da-dim">log</span>
            </div>
            {recent.length === 0 && <p className="font-body text-sm text-da-dim">Belum ada pull. Coba summon pertamamu!</p>}
            <ul className="flex flex-col gap-2">
              {recent.slice(0, 9).map((c, i) => (
                <li
                  key={`${c.at}-${i}`}
                  className="flex items-center gap-2.5 rounded-[10px] border-2 px-2.5 py-2"
                  style={{ borderColor: c.rarity === 5 ? COLORS.yellow : COLORS.line, background: c.rarity === 5 ? '#2e2a17' : COLORS.inset }}
                >
                  <Tag color={RARITY[c.rarity].color} outlined className="w-8 justify-center text-[10px]">{c.rarity}★</Tag>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-body text-sm font-bold text-da-text">{c.name}</span>
                    <span className="block font-mono text-[10px] text-da-dim">{timeAgo(c.at)}</span>
                  </span>
                  {c.is_new && <Tag color={COLORS.pink} className="text-[9px]">NEW</Tag>}
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </main>

      {results && results.length > 0 && (
        <SummonResult
          key={results.map((r) => r.card_id).join('-') + results.length}
          results={results}
          onClose={() => setResults(null)}
          onInventory={() => navigate('/inventory')}
          onAgain={() => summon(lastCount)}
          canAgain={gold >= (lastCount === 10 ? cost10 : cost1) && !busy}
        />
      )}
    </ArenaBackground>
  );
}
