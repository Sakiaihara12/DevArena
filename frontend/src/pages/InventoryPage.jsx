import React, { useMemo, useRef, useState } from 'react';
import Navbar from '../components/Navbar';
import { useGame } from '../context/GameContext';

// ===== Design tokens (sama dengan Dashboard & Gacha) =====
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
  5: { color: '#FFC400' },
  4: { color: '#A855F7' },
  3: { color: '#3B82F6' },
};
const TYPE_INFO = {
  DMG: { color: '#FF4D7A', label: 'DAMAGE', desc: 'Menyerang langsung ke HP lawan.' },
  SHIELD: { color: '#38BDF8', label: 'SHIELD', desc: 'Menahan damage yang masuk ke HP kamu.' },
  HEAL: { color: '#4ADE80', label: 'HEAL', desc: 'Memulihkan HP kamu.' },
};

// Samakan dengan logika upgradeCard di GameContext
const UPGRADE_GOLD = 200;
const UPGRADE_DUP = 1;
const UPGRADE_MULT = 1.15; // +15% ATK

const FILTERS = [
  { key: 'all', label: 'SEMUA' },
  { key: 5, label: '5★' },
  { key: 4, label: '4★' },
  { key: 3, label: '3★' },
];

const getValue = (c) => c.value ?? c.power ?? c.atk ?? c.attack ?? 0;
const getType = (c) => (c.type || 'DMG').toUpperCase();
const getDupes = (c) => c.duplicates ?? c.dupes ?? c.dupCount ?? 0;

// ===== Isi kartu (dipakai di grid & preview) =====
function CardFace({ card, small = false }) {
  const r = RARITY[card.rarity] || RARITY[3];
  const type = getType(card);
  const t = TYPE_INFO[type] || TYPE_INFO.DMG;

  return (
    <div className={`flex flex-col h-full ${small ? 'p-2' : 'p-3'}`} style={{ background: '#0E1019' }}>
      <div className="flex items-center justify-between" style={{ fontFamily: FONT_MONO }}>
        <span className={small ? 'text-[8px]' : 'text-[11px]'} style={{ color: r.color }}>
          {'★'.repeat(card.rarity || 3)}
        </span>
        <span className={small ? 'text-[8px]' : 'text-[11px]'} style={{ color: C.muted }}>Lv.{card.level ?? 1}</span>
      </div>
      <div
        className={`mt-2 flex items-center justify-center font-bold ${small ? 'h-[66px] text-lg' : 'h-[110px] text-2xl'}`}
        style={{ background: '#08090F', color: r.color, fontFamily: FONT_MONO }}
      >
        {card.icon || '</>'}
      </div>
      <p className={`mt-2 font-semibold truncate ${small ? 'text-[10px]' : 'text-[13px]'}`} style={{ color: C.text }}>
        {card.name}
      </p>
      <div className="mt-1 flex items-center justify-between">
        <span className={small ? 'text-xs' : 'text-base'} style={{ fontFamily: FONT_MONO, color: C.text }}>
          {getValue(card)}
        </span>
        <span
          className="text-[8px] px-1.5 py-[1px] tracking-wider"
          style={{ border: `1px solid ${t.color}`, color: t.color, fontFamily: FONT_MONO }}
        >
          {type}
        </span>
      </div>
    </div>
  );
}

// ===== Kartu grid: outline ikut mouse + ring cyan saat dipilih =====
function InventoryCard({ card, selected, onClick }) {
  const r = RARITY[card.rarity] || RARITY[3];
  const ref = useRef(null);
  const [hover, setHover] = useState(false);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  return (
    <button
      onClick={onClick}
      className="w-full p-[5px] cursor-pointer text-left transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none"
      style={{ outline: selected ? `2px solid ${C.cyan}` : '2px solid transparent', outlineOffset: '-2px' }}
    >
      <div
        ref={ref}
        onMouseMove={handleMove}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="relative w-full p-[2px] transition-shadow duration-300"
        style={{
          background: hover || selected ? `${r.color}66` : `${r.color}33`,
          boxShadow: hover || selected ? `0 0 20px ${r.color}40` : 'none',
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: hover ? 1 : 0,
            background: `radial-gradient(160px circle at var(--x, 50%) var(--y, 50%), ${r.color}, transparent 70%)`,
          }}
        />
        <div className="relative z-10">
          <CardFace card={card} />
        </div>
      </div>
    </button>
  );
}

// ===== Kotak stat level / attack =====
function StatDelta({ label, from, to }) {
  return (
    <div className="flex-1 px-3 py-3" style={{ border: `1px solid ${C.border}` }}>
      <p className="text-[10px] tracking-[0.15em]" style={{ color: C.muted, fontFamily: FONT_MONO }}>{label}</p>
      <p className="mt-1 text-xl" style={{ fontFamily: FONT_MONO, color: C.text }}>
        {from} <span className="text-sm" style={{ color: C.muted }}>→</span> <span style={{ color: C.cyan }}>{to}</span>
      </p>
    </div>
  );
}

export default function InventoryPage() {
  const { user = {}, inventory = [], upgradeCard } = useGame();
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [flash, setFlash] = useState(false);
  const [upgradeError, setUpgradeError] = useState('');

  const gold = user.bits ?? user.gold ?? 0;

  const cards = useMemo(() => {
    const list = filter === 'all' ? inventory : inventory.filter((c) => c.rarity === filter);
    return [...list].sort((a, b) => (b.rarity || 0) - (a.rarity || 0));
  }, [inventory, filter]);

  // Selalu ambil data terbaru dari inventory supaya panel ikut update setelah upgrade
  const selected = inventory.find((c) => c.id === selectedId) || cards[0] || null;

  const handleUpgrade = async (method) => {
    if (!selected || !upgradeCard) return;
    setUpgradeError('');
    try {
      await upgradeCard(selected.id, method);
      setFlash(true);
      setTimeout(() => setFlash(false), 500);
    } catch (err) { setUpgradeError(err.message || 'Upgrade gagal.'); }
  };

  const dupes = selected ? getDupes(selected) : 0;
  const canGold = gold >= UPGRADE_GOLD;
  const canDup = dupes >= UPGRADE_DUP;
  const type = selected ? getType(selected) : 'DMG';
  const typeInfo = TYPE_INFO[type] || TYPE_INFO.DMG;
  const r = selected ? RARITY[selected.rarity] || RARITY[3] : RARITY[3];

  return (
    <div className="min-h-screen lg:h-screen flex flex-col lg:overflow-hidden text-white" style={{ background: C.bg }}>
      <style>{`
        @keyframes upg-flash { 0% { box-shadow: 0 0 0 ${C.cyan}00; } 50% { box-shadow: 0 0 40px ${C.cyan}aa; } 100% { box-shadow: 0 0 0 ${C.cyan}00; } }
        .upg-flash { animation: upg-flash 0.5s ease-out; }
        .dv-scroll { scrollbar-width: thin; scrollbar-color: #2A2E3E transparent; }
        .dv-scroll::-webkit-scrollbar { width: 6px; }
        .dv-scroll::-webkit-scrollbar-thumb { background: #2A2E3E; }
      `}</style>

      <Navbar />

      <main className="flex-1 lg:min-h-0 w-full max-w-[1240px] mx-auto px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_366px] gap-8 lg:h-full lg:min-h-0">
          {/* ===== Kiri: header + grid ===== */}
          <section className="flex flex-col lg:min-h-0">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
              <div>
                <p className="text-xs tracking-[0.2em] uppercase" style={{ color: C.cyan, fontFamily: FONT_MONO }}>
                  // {cards.length} kartu ditampilkan
                </p>
                <h1 className="mt-1 text-4xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
                  Inventory
                </h1>
              </div>

              <div className="flex gap-2">
                {FILTERS.map((f) => {
                  const active = filter === f.key;
                  return (
                    <button
                      key={f.key}
                      onClick={() => setFilter(f.key)}
                      className="min-w-[62px] px-4 py-2.5 text-xs tracking-[0.15em] cursor-pointer transition-colors hover:text-[#E8EAF2]"
                      style={{
                        fontFamily: FONT_MONO,
                        border: `${active ? 2 : 1}px solid ${active ? C.cyan : C.border}`,
                        color: active ? C.cyan : C.muted,
                        background: active ? `${C.cyan}12` : 'transparent',
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto dv-scroll lg:pr-2 -m-[5px] p-[5px] grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2 content-start">
              {cards.map((card) => (
                <InventoryCard
                  key={card.id}
                  card={card}
                  selected={selected?.id === card.id}
                  onClick={() => setSelectedId(card.id)}
                />
              ))}
              {cards.length === 0 && (
                <p className="col-span-full text-sm py-10 text-center" style={{ color: C.muted }}>Belum ada kartu dengan rarity ini.</p>
              )}
            </div>
          </section>

          {/* ===== Kanan: detail & upgrade ===== */}
          <aside className="p-6 lg:self-start lg:max-h-full lg:overflow-y-auto dv-scroll" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <h2 className="text-sm tracking-[0.15em] uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.muted }}>
              Detail & Upgrade
            </h2>

            {upgradeError && <p role="alert" className="mt-3 text-sm text-[#FF6B6B]">{upgradeError}</p>}
            {!selected ? (
              <p className="mt-6 text-sm" style={{ color: C.dim }}>Pilih kartu untuk melihat detail.</p>
            ) : (
              <>
                <div className="mt-5 flex items-start gap-4">
                  <div
                    key={`${selected.id}-${selected.level}`}
                    className={`w-[104px] shrink-0 p-[2px] ${flash ? 'upg-flash' : ''}`}
                    style={{ background: r.color, boxShadow: `0 0 16px ${r.color}40` }}
                  >
                    <CardFace card={selected} small />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm" style={{ color: r.color }}>{'★'.repeat(selected.rarity || 3)}</p>
                    <h3 className="text-xl font-bold leading-tight" style={{ color: C.text }}>{selected.name}</h3>
                    <span
                      className="inline-block mt-2 text-[10px] px-2 py-0.5 tracking-wider"
                      style={{ border: `1px solid ${typeInfo.color}`, color: typeInfo.color, fontFamily: FONT_MONO }}
                    >
                      {typeInfo.label}
                    </span>
                  </div>
                </div>

                <p className="mt-5 text-sm leading-relaxed" style={{ color: C.muted }}>
                  {selected.description || typeInfo.desc}
                </p>

                <div className="mt-5 flex gap-3">
                  <StatDelta label="LEVEL" from={selected.level ?? 1} to={(selected.level ?? 1) + 1} />
                  <StatDelta
                    label={type === 'DMG' ? 'ATTACK' : type}
                    from={getValue(selected)}
                    to={Math.round(getValue(selected) * UPGRADE_MULT)}
                  />
                </div>

                <div className="my-5" style={{ borderTop: `1px solid ${C.border}` }} />

                <p className="text-[10px] tracking-[0.15em]" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                  PILIH BAHAN UPGRADE
                </p>

                <button
                  onClick={() => handleUpgrade('gold')}
                  disabled={!canGold}
                  className="mt-3 w-full py-3.5 text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
                >
                  Upgrade / {UPGRADE_GOLD} Gold
                </button>
                <button
                  onClick={() => handleUpgrade('duplicate')}
                  disabled={!canDup}
                  className="mt-2 w-full py-3.5 text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-colors hover:bg-[#00F0FF]/10 disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{ border: `1px solid ${C.cyan}`, color: C.cyan, fontFamily: FONT_DISPLAY }}
                >
                  Upgrade / {UPGRADE_DUP} Duplikat
                </button>

                <p className="mt-3 text-[11px]" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                  Duplikat dimiliki: ×{dupes} · Gold: {gold.toLocaleString('id-ID')}
                </p>
              </>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}