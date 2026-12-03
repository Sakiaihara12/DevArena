import React from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useGame } from '../context/GameContext';

// ===== Design tokens (sesuai desain) =====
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
  red: '#FF4D7A',
  green: '#4ADE80',
};

const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const RARITY = {
  5: { color: '#FFC400', glow: '0 0 18px rgba(255,196,0,0.35)' },
  4: { color: '#A855F7', glow: 'none' },
  3: { color: '#3B82F6', glow: 'none' },
};

const TYPE_BADGE = {
  DMG: { color: '#FF4D7A' },
  SHIELD: { color: '#38BDF8' },
  HEAL: { color: '#4ADE80' },
};

const PITY_MAX = 50;

// ===== Kartu deck (versi dashboard) =====
// Outline mengikuti mouse: wrapper 2px berisi radial-gradient di posisi kursor,
// kartu di dalamnya menutupi bagian tengah sehingga yang terlihat hanya "border".
function DeckCard({ card }) {
  const rarity = RARITY[card.rarity] || RARITY[3];
  const type = (card.type || 'DMG').toUpperCase();
  const badge = TYPE_BADGE[type] || TYPE_BADGE.DMG;
  const value = card.value ?? card.power ?? card.atk ?? card.attack ?? 0;
  const ref = React.useRef(null);
  const [hover, setHover] = React.useState(false);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="relative w-full min-w-0 p-[2px] transition-shadow duration-300"
      style={{
        background: `${rarity.color}33`, // outline redup saat diam
        boxShadow: hover ? `0 0 22px ${rarity.color}40` : 'none',
      }}
    >
      {/* Spotlight border yang mengikuti kursor */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: hover ? 1 : 0,
          background: `radial-gradient(160px circle at var(--x, 50%) var(--y, 50%), ${rarity.color}, transparent 70%)`,
        }}
      />
      {/* Glow lembut di dalam kartu */}
      <div
        className="pointer-events-none absolute inset-[2px] z-20 transition-opacity duration-300"
        style={{
          opacity: hover ? 1 : 0,
          background: `radial-gradient(220px circle at var(--x, 50%) var(--y, 50%), ${rarity.color}14, transparent 60%)`,
        }}
      />

    <div className="relative z-10 p-3 flex flex-col h-full" style={{ background: '#0E1019' }}>
      <div className="flex items-center justify-between text-[11px]" style={{ fontFamily: FONT_MONO }}>
        <span style={{ color: rarity.color, letterSpacing: '1px' }}>{'★'.repeat(card.rarity || 3)}</span>
        <span style={{ color: C.muted }}>Lv.{card.level ?? 1}</span>
      </div>

      <div
        className="mt-2 h-[90px] flex items-center justify-center text-2xl font-bold"
        style={{ background: '#08090F', color: rarity.color, fontFamily: FONT_MONO }}
      >
        {card.icon || '</>'}
      </div>

      <p className="mt-2 text-[13px] font-semibold truncate" style={{ color: C.text }}>
        {card.name}
      </p>

      <div className="mt-1 flex items-center justify-between">
        <span className="text-base" style={{ fontFamily: FONT_MONO, color: C.text }}>{value}</span>
        <span
          className="text-[8px] px-1.5 py-[1px] tracking-wider"
          style={{ border: `1px solid ${badge.color}`, color: badge.color, fontFamily: FONT_MONO }}
        >
          {type}
        </span>
      </div>
    </div>
    </div>
  );
}

// ===== Kotak statistik kecil di kanan atas =====
function StatBox({ label, value, color = C.text }) {
  return (
    <div
      className="px-4 py-3 min-w-0 transition-colors duration-200 hover:border-[#3A4058]"
      style={{ background: C.panel, border: `1px solid ${C.border}` }}
    >
      <p className="text-[10px] tracking-[0.15em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>
        {label}
      </p>
      <p className="mt-1 text-xl" style={{ color, fontFamily: FONT_MONO }}>{value}</p>
    </div>
  );
}

// ===== Tile aksi besar (Battle / Gacha / Deck) =====
function ActionTile({ index, label, title, subtitle, bg, fg, sub, border, onClick }) {
  return (
    <button
      onClick={onClick}
      className="text-left h-[184px] p-6 flex flex-col justify-between cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(0,240,255,0.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00F0FF]"
      style={{ background: bg, color: fg, border: border ? `1px solid ${border}` : 'none' }}
    >
      <span className="text-[11px] tracking-[0.15em] uppercase" style={{ fontFamily: FONT_MONO, opacity: 0.85 }}>
        {index} / {label}
      </span>
      <div>
        <h3 className="text-[28px] font-bold uppercase tracking-wide leading-none" style={{ fontFamily: FONT_DISPLAY }}>
          {title}
        </h3>
        <p className="mt-2 text-sm" style={{ color: sub }}>{subtitle}</p>
      </div>
    </button>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const game = useGame();
  const { user = {}, inventory = [], activeDeck = [] } = game;
  const matchHistory = game.history || game.matchHistory || [];

  const pity = user.pity ?? 0;
  const pullsLeft = Math.max(PITY_MAX - pity, 0);
  const totalAtk = activeDeck.reduce((sum, c) => sum + (c.value ?? c.power ?? c.atk ?? c.attack ?? 0), 0);
  const recentMatches = matchHistory.slice(0, 3);

  return (
    <div className="min-h-screen flex flex-col text-white" style={{ background: C.bg }}>
      <Navbar />

      <main className="flex-1 w-full max-w-[1240px] mx-auto px-6 lg:px-8 py-8 flex flex-col justify-center gap-7">
        {/* ===== Header ===== */}
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase" style={{ color: C.cyan, fontFamily: FONT_MONO }}>
              // Welcome back
            </p>
            <h1 className="mt-1 text-4xl md:text-[40px] font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              {user.username || user.name || 'Player'}
            </h1>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:min-w-[460px]">
            <StatBox label="Match" value={user.matches ?? 0} />
            <StatBox label="Menang" value={user.wins ?? 0} color={C.cyan} />
            <StatBox label="Koleksi" value={`${inventory.length} kartu`} />
            <StatBox label="Pity" value={`${pity}/${PITY_MAX}`} color={C.gold} />
          </div>
        </section>

        {/* ===== Action tiles ===== */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-[18px]">
          <ActionTile
            index="01" label="Battle" title="Masuk Arena"
            subtitle="Latihan vs AI Bot atau PvP 1 vs 1"
            bg={C.cyan} fg="#05070E" sub="#05070E"
            onClick={() => navigate('/lobby')}
          />
          <ActionTile
            index="02" label="Gacha" title="Summon Kartu"
            subtitle={`${pullsLeft} pull lagi menuju jaminan 5★`}
            bg={C.yellow} fg="#05070E" sub="#05070E"
            onClick={() => navigate('/gacha')}
          />
          <ActionTile
            index="03" label="Deck" title="Deck Builder"
            subtitle="Atur 5 kartu aktif sebelum bertanding"
            bg={C.panel} fg={C.text} sub={C.muted} border={C.border}
            onClick={() => navigate('/deck')}
          />
        </section>

        {/* ===== Deck aktif + Match terakhir ===== */}
        <section className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-[18px] items-stretch">
          {/* Deck aktif */}
          <div className="p-6 flex flex-col" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm tracking-[0.15em] uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.muted }}>
                Deck Aktif — {activeDeck.name || 'Main Deck'}
              </h2>
              <p className="text-xs" style={{ fontFamily: FONT_MONO, color: C.text }}>
                TOTAL ATK <span style={{ color: C.yellow }}>{totalAtk}</span>
                <span style={{ color: C.dim }}> · </span>
                <button onClick={() => navigate('/deck')} className="cursor-pointer hover:underline" style={{ color: C.cyan }}>
                  Ubah deck
                </button>
              </p>
            </div>

            <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 content-center">
              {activeDeck.map((card) => (
                <DeckCard key={card.id} card={card} />
              ))}
              {activeDeck.length === 0 && (
                <p className="col-span-full text-sm py-10 text-center" style={{ color: C.muted }}>Belum ada kartu di deck.</p>
              )}
            </div>
          </div>

          {/* Match terakhir */}
          <div className="p-6 flex flex-col" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <div className="flex items-center justify-between pb-4" style={{ borderBottom: `1px solid ${C.border}` }}>
              <h2 className="text-sm tracking-[0.15em] uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.muted }}>
                Match Terakhir
              </h2>
              <button onClick={() => navigate('/history')} className="text-sm cursor-pointer hover:underline" style={{ color: C.cyan }}>
                Semua riwayat
              </button>
            </div>

            {recentMatches.length === 0 && (
              <p className="flex-1 flex items-center justify-center text-sm py-6" style={{ color: C.muted }}>Belum ada match.</p>
            )}

            {recentMatches.map((m, i) => {
              const win = m.won === true || String(m.result || '').toLowerCase() === 'win';
              const badgeColor = win ? C.cyan : C.red;
              return (
                <button
                  key={m.id ?? i}
                  onClick={() => navigate('/history')}
                  className="w-full text-left flex items-center gap-3 py-4 px-2 -mx-2 cursor-pointer transition-colors hover:bg-white/[0.03]"
                  style={{ borderBottom: i < recentMatches.length - 1 ? `1px solid ${C.border}` : 'none' }}
                >
                  <span
                    className="w-[74px] text-center text-[10px] py-1 tracking-[0.15em]"
                    style={{ border: `1px solid ${badgeColor}`, color: badgeColor, fontFamily: FONT_MONO }}
                  >
                    {win ? 'MENANG' : 'KALAH'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: C.text }}>vs {m.opponent}</p>
                    <p className="text-[11px] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                      {m.mode || '—'} · <span className="normal-case">{m.date || 'Hari ini'}</span>
                    </p>
                  </div>
                  <span className="text-sm" style={{ color: C.yellow, fontFamily: FONT_MONO }}>
                    +{typeof m.reward === 'number' ? m.reward : parseInt(String(m.reward ?? 0).replace(/[^\d]/g, ''), 10) || 0} G
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}