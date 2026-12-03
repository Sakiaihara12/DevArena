import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useGame } from '../context/GameContext';

// ===== Design tokens (sama dengan Dashboard) =====
const C = {
  bg: '#0A0C13',
  panel: '#12141E',
  border: '#2A2E3E',
  cyan: '#00F0FF',
  yellow: '#FFF000',
  gold: '#FFC400',
  text: '#E8EAF2',
  muted: '#8A90A6',
  dim: '#5C6278',
};
const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const RARITY = {
  5: { color: '#FFC400', label: 'Legendary', rate: '2%' },
  4: { color: '#A855F7', label: 'Epic', rate: '13%' },
  3: { color: '#3B82F6', label: 'Common', rate: '85%' },
};
const TYPE_BADGE = { DMG: '#FF4D7A', SHIELD: '#38BDF8', HEAL: '#4ADE80' };

const PITY_MAX = 50;
const COST_1 = 100;
const COST_10 = 900;
const ANIM_MS = 1600;

const cardKey = (c) => c.baseId ?? c.cardId ?? c.name;

// ===== Kartu hasil pull =====
function RevealCard({ card, big = false, delay = 0 }) {
  const r = RARITY[card.rarity] || RARITY[3];
  const type = (card.type || 'DMG').toUpperCase();
  const badge = TYPE_BADGE[type] || TYPE_BADGE.DMG;
  const value = card.value ?? card.power ?? card.atk ?? card.attack ?? 0;

  return (
    <div
      className={`gacha-pop flex flex-col ${big ? 'w-[300px] p-5' : 'w-[150px] p-3'}`}
      style={{
        animationDelay: `${delay}ms`,
        background: C.panel,
        border: `${big ? 3 : 2}px solid ${r.color}`,
        boxShadow: card.rarity >= 4 ? `0 0 ${big ? 28 : 16}px ${r.color}66` : 'none',
      }}
    >
      <div className="flex items-center justify-between" style={{ fontFamily: FONT_MONO }}>
        <span className={big ? 'text-base' : 'text-[11px]'} style={{ color: r.color }}>
          {'★'.repeat(card.rarity || 3)}
        </span>
        <span className={big ? 'text-sm' : 'text-[11px]'} style={{ color: C.muted }}>
          Lv.{card.level ?? 1}
        </span>
      </div>

      <div
        className={`mt-3 flex items-center justify-center font-bold ${big ? 'h-[300px] text-5xl' : 'h-[100px] text-2xl'}`}
        style={{ background: '#08090F', color: r.color, fontFamily: FONT_MONO }}
      >
        {card.icon || '</>'}
      </div>

      <p className={`mt-3 font-semibold truncate ${big ? 'text-lg' : 'text-[13px]'}`} style={{ color: C.text }}>
        {card.name}
      </p>
      <div className="mt-1 flex items-center justify-between">
        <span className={big ? 'text-2xl' : 'text-base'} style={{ fontFamily: FONT_MONO, color: C.text }}>
          {value}
        </span>
        <span
          className={`tracking-wider ${big ? 'text-xs px-2 py-1' : 'text-[8px] px-1.5 py-[1px]'}`}
          style={{ border: `1px solid ${badge}`, color: badge, fontFamily: FONT_MONO }}
        >
          {type}
        </span>
      </div>
    </div>
  );
}

// ===== Portal di tengah =====
function Portal({ summoning }) {
  return (
    <div className="relative w-[330px] h-[330px] flex items-center justify-center">
      {/* ring luar */}
      <div className="absolute inset-0 rounded-full" style={{ border: `1px solid ${C.border}` }} />
      {/* ring putus-putus berputar */}
      <div
        className="absolute inset-[34px] rounded-full"
        style={{
          border: `2px dashed ${C.cyan}`,
          animation: `portal-spin ${summoning ? '0.8s' : '18s'} linear infinite`,
        }}
      />
      {/* glow */}
      <div
        className="absolute inset-[50px] rounded-full transition-all duration-500"
        style={{
          background: `radial-gradient(circle, ${C.yellow}${summoning ? '40' : '14'} 0%, transparent 70%)`,
          transform: summoning ? 'scale(1.15)' : 'scale(1)',
        }}
      />
      {/* ring dalam */}
      <div
        className="relative w-[182px] h-[182px] rounded-full flex flex-col items-center justify-center"
        style={{
          border: `2px solid ${C.yellow}`,
          animation: summoning ? 'portal-pulse 0.4s ease-in-out infinite alternate' : 'none',
        }}
      >
        <span className="text-xl font-bold tracking-widest" style={{ fontFamily: FONT_DISPLAY, color: C.yellow }}>
          PORTAL
        </span>
        <span className="text-[10px] tracking-[0.2em] mt-1" style={{ color: C.muted, fontFamily: FONT_MONO }}>
          {summoning ? 'SUMMONING...' : 'READY'}
        </span>
      </div>
    </div>
  );
}

export default function GachaPage() {
  const navigate = useNavigate();
  const { user = {}, inventory = [], pullGacha, loadGachaInfo, gachaInfo } = useGame();

  const [summoning, setSummoning] = useState(false);
  const [skipAnim, setSkipAnim] = useState(false);
  const [results, setResults] = useState(null); // array hasil pull terakhir
  const [history, setHistory] = useState([]); // daftar "Pull terakhir"

  const gold = user.bits ?? user.gold ?? 0;
  const pity = gachaInfo?.pity_counter ?? user.pity ?? 0;
  const pityLimit = gachaInfo?.pity_limit ?? PITY_MAX;
  const costOne = gachaInfo?.cost?.[1] ?? COST_1;
  const costTen = gachaInfo?.cost?.[10] ?? COST_10;
  const pullsLeft = Math.max(pityLimit - pity, 0);

  useEffect(() => { loadGachaInfo?.().catch((err) => console.error(err)); }, [loadGachaInfo]);

  const doPull = async (count) => {
    const cost = count === 10 ? costTen : costOne;
    if (summoning || gold < cost || !pullGacha) return;
    setSummoning(true);
    try {
      const pulled = await pullGacha(count);
      const finish = () => {
        setSummoning(false);
        setResults(pulled);
        setHistory((h) => [...[...pulled].reverse(), ...h].slice(0, 8));
      };
      if (skipAnim) finish();
      else setTimeout(finish, ANIM_MS);
    } catch (err) {
      setSummoning(false);
      window.alert(err.message || 'Gacha gagal.');
    }
  };

  // Tutup layar reveal dengan Esc / Enter
  useEffect(() => {
    if (!results) return;
    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') setResults(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [results]);

  const best = results ? Math.max(...results.map((c) => c.rarity || 3)) : 3;
  const bestR = RARITY[best];

  return (
    <div className="min-h-screen flex flex-col text-white" style={{ background: C.bg }}>
      <style>{`
        @keyframes portal-spin { to { transform: rotate(360deg); } }
        @keyframes portal-pulse { from { box-shadow: 0 0 0 ${C.yellow}00; } to { box-shadow: 0 0 40px ${C.yellow}99; } }
        @keyframes gacha-pop { from { opacity: 0; transform: translateY(16px) scale(0.92); } to { opacity: 1; transform: none; } }
        .gacha-pop { opacity: 0; animation: gacha-pop 0.45s ease-out forwards; }
      `}</style>

      <Navbar />

      <main className="flex-1 w-full max-w-[1240px] mx-auto px-6 lg:px-8 py-8 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr_290px] gap-8 items-stretch">
          {/* ===== Kiri: info banner ===== */}
          <aside className="p-6 flex flex-col" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <p className="text-xs tracking-[0.2em] uppercase font-bold" style={{ color: C.yellow, fontFamily: FONT_MONO }}>
              // Banner Standar
            </p>
            <h1 className="mt-1 text-2xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              Gacha Summon
            </h1>

            <div className="mt-5 flex items-center justify-between text-[11px] tracking-[0.15em]" style={{ fontFamily: FONT_MONO }}>
              <span style={{ color: C.muted }}>PITY 5★</span>
              <span className="text-sm" style={{ color: C.gold }}>{pity}/{pityLimit}</span>
            </div>
            <div className="mt-2 h-3" style={{ border: `1px solid ${C.border}` }}>
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${(pity / pityLimit) * 100}%`, background: C.gold }}
              />
            </div>
            <p className="mt-2 text-sm" style={{ color: C.muted }}>
              {pullsLeft} pull lagi dijamin dapat kartu 5★.
            </p>

            <div className="my-5" style={{ borderTop: `1px solid ${C.border}` }} />

            <p className="text-[11px] tracking-[0.15em]" style={{ color: C.muted, fontFamily: FONT_MONO }}>PELUANG</p>
            <ul className="mt-3 space-y-3">
              {[5, 4, 3].map((n) => (
                <li key={n} className="flex items-center gap-3 text-sm">
                  <span className="w-2.5 h-2.5" style={{ background: RARITY[n].color }} />
                  <span style={{ color: C.text }}>{'★'.repeat(n)} {RARITY[n].label}</span>
                  <span className="ml-auto" style={{ color: C.text, fontFamily: FONT_MONO }}>{RARITY[n].rate}</span>
                </li>
              ))}
            </ul>

            <p className="mt-auto pt-6 text-[13px] leading-relaxed" style={{ color: C.muted }}>
              Kartu yang sudah dimiliki masuk sebagai duplikat (bahan upgrade).
            </p>
          </aside>

          {/* ===== Tengah: portal + tombol ===== */}
          <section className="flex flex-col items-center justify-center py-4">
            <Portal summoning={summoning} />

            <div className="mt-8 flex gap-4">
              <button
                onClick={() => doPull(1)}
                disabled={summoning || gold < costOne}
                className="w-[143px] py-3 text-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:bg-[#FFF000]/10 enabled:active:scale-95"
                style={{ border: `2px solid ${C.yellow}`, color: C.yellow }}
              >
                <span className="block text-base font-bold" style={{ fontFamily: FONT_DISPLAY }}>PULL ×1</span>
                <span className="block text-[11px] mt-0.5" style={{ fontFamily: FONT_MONO }}>{costOne} G</span>
              </button>
              <button
                onClick={() => doPull(10)}
                disabled={summoning || gold < costTen}
                className="w-[143px] py-3 text-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:opacity-90 hover:shadow-[0_0_24px_rgba(255,240,0,0.35)] enabled:active:scale-95"
                style={{ background: C.yellow, color: '#05070E' }}
              >
                <span className="block text-base font-bold" style={{ fontFamily: FONT_DISPLAY }}>PULL ×10</span>
                <span className="block text-[11px] mt-0.5" style={{ fontFamily: FONT_MONO }}>{costTen} G</span>
              </button>
            </div>

            <label className="mt-8 flex items-center gap-2 text-sm cursor-pointer select-none" style={{ color: C.muted }}>
              <input
                type="checkbox"
                checked={skipAnim}
                onChange={(e) => setSkipAnim(e.target.checked)}
                className="accent-[#00F0FF]"
              />
              Skip animasi
            </label>
          </section>

          {/* ===== Kanan: pull terakhir ===== */}
          <aside className="p-6 flex flex-col lg:min-h-0" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <h2 className="text-sm tracking-[0.15em] uppercase pb-3" style={{ fontFamily: FONT_DISPLAY, color: C.muted, borderBottom: `1px solid ${C.border}` }}>
              Pull Terakhir
            </h2>
            {history.length === 0 && (
              <p className="flex-1 flex items-center justify-center text-sm" style={{ color: C.dim }}>Belum ada pull.</p>
            )}
            <ul>
              {history.map((c, i) => (
                <li key={`${c.id ?? c.name}-${i}`} className="gacha-pop flex items-center gap-3 py-2.5 px-2 -mx-2 transition-colors hover:bg-white/[0.03]" style={{ borderBottom: `1px solid ${C.border}` }}>
                  <span className="w-2.5 h-2.5 shrink-0" style={{ background: (RARITY[c.rarity] || RARITY[3]).color }} />
                  <span className="text-sm truncate" style={{ color: C.text }}>{c.name}</span>
                  <span className="ml-auto text-[11px] whitespace-nowrap" style={{ color: c.isNew ? C.cyan : C.muted, fontFamily: FONT_MONO }}>
                    {c.rarity}★ · {c.isNew ? 'BARU' : 'DUP'}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </main>

      {/* ===== Reveal hasil ===== */}
      {results && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 py-10 overflow-y-auto"
          style={{ background: 'rgba(8,9,14,0.96)' }}
        >
          <h2
            className="gacha-pop text-3xl md:text-5xl font-bold uppercase text-center"
            style={{ fontFamily: FONT_DISPLAY, color: bestR.color }}
          >
            {'★'.repeat(best)} {bestR.label}!
          </h2>

          {results.length === 1 ? (
            <>
              <div className="mt-10">
                <RevealCard card={results[0]} big delay={150} />
              </div>
              <p className="mt-8 text-lg" style={{ color: C.muted }}>
                {results[0].name} · {results[0].isNew ? 'kartu baru' : 'duplikat'}
              </p>
            </>
          ) : (
            <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
              {results.map((c, i) => (
                <div key={`${c.id ?? c.name}-${i}`} className="relative">
                  <RevealCard card={c} delay={120 * i} />
                  {c.isNew && (
                    <span
                      className="absolute -top-2 -right-2 text-[9px] px-1.5 py-0.5 font-bold tracking-wider"
                      style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_MONO }}
                    >
                      BARU
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="mt-6 text-xs" style={{ color: C.dim, fontFamily: FONT_MONO }}>Tekan Esc untuk menutup</p>
          <div className="mt-4 flex items-center gap-8">
            <button onClick={() => navigate('/inventory')} className="text-lg cursor-pointer hover:underline" style={{ color: C.cyan }}>
              Lihat di Inventory
            </button>
            <button onClick={() => setResults(null)} className="text-lg cursor-pointer hover:text-white" style={{ color: C.muted }}>
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}