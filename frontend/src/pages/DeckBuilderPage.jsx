import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useGame } from '../context/GameContext';

// ===== Design tokens (sama dengan halaman lain) =====
const C = {
  bg: '#0A0C13',
  panel: '#12141E',
  border: '#2A2E3E',
  cyan: '#00F0FF',
  yellow: '#FFF000',
  text: '#E8EAF2',
  muted: '#8A90A6',
  dim: '#5C6278',
  red: '#FF4D7A',
};
const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const RARITY = { 5: '#FFC400', 4: '#A855F7', 3: '#3B82F6' };
const TYPE_COLOR = { DMG: '#FF4D7A', SHIELD: '#38BDF8', HEAL: '#4ADE80' };
const DECK_SIZE = 15;

const getValue = (c) => c.value ?? c.power ?? c.atk ?? c.attack ?? 0;
const getType = (c) => (c.type || 'DMG').toUpperCase();

// ===== Isi kartu, size: 'lg' (slot) | 'sm' (koleksi) =====
function CardFace({ card, size = 'sm' }) {
  const color = RARITY[card.rarity] || RARITY[3];
  const type = getType(card);
  const lg = size === 'lg';

  return (
    <div className={`flex flex-col h-full ${lg ? 'p-3' : 'p-2'}`} style={{ background: '#0E1019' }}>
      <div className="flex items-center justify-between" style={{ fontFamily: FONT_MONO }}>
        <span className={lg ? 'text-[11px]' : 'text-[9px]'} style={{ color }}>{'★'.repeat(card.rarity || 3)}</span>
        <span className={lg ? 'text-[11px]' : 'text-[9px]'} style={{ color: C.muted }}>Lv.{card.level ?? 1}</span>
      </div>
      <div
        className={`mt-2 flex items-center justify-center font-bold ${lg ? 'h-[120px] text-3xl' : 'h-[52px] text-lg'}`}
        style={{ background: '#08090F', color, fontFamily: FONT_MONO }}
      >
        {card.icon || '</>'}
      </div>
      <p className={`mt-2 font-semibold leading-tight ${lg ? 'text-[13px] truncate' : 'text-[11px] line-clamp-2'}`} style={{ color: C.text }}>
        {card.name}
      </p>
      <div className="mt-auto pt-1 flex items-center justify-between">
        <span className={lg ? 'text-base' : 'text-[13px]'} style={{ fontFamily: FONT_MONO, color: C.text }}>
          {getValue(card)}
        </span>
        <span
          className="text-[8px] px-1.5 py-[1px] tracking-wider"
          style={{ border: `1px solid ${TYPE_COLOR[type] || TYPE_COLOR.DMG}`, color: TYPE_COLOR[type] || TYPE_COLOR.DMG, fontFamily: FONT_MONO }}
        >
          {type}
        </span>
      </div>
    </div>
  );
}

// ===== Wrapper outline ikut mouse =====
function Spotlight({ color, active = true, glow = false, className = '', children }) {
  const ref = useRef(null);
  const [hover, setHover] = useState(false);
  const on = hover && active;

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
      className={`relative p-[2px] transition-shadow duration-300 ${className}`}
      style={{ background: glow ? color : `${color}55`, boxShadow: on || glow ? `0 0 18px ${color}40` : 'none' }}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: on ? 1 : 0,
          background: `radial-gradient(150px circle at var(--x, 50%) var(--y, 50%), ${color}, transparent 70%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export default function DeckBuilderPage() {
  const navigate = useNavigate();
  const { inventory = [], deckIds = [], toggleDeckCard, activateDeck } = useGame();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const byId = useMemo(() => new Map(inventory.map((c) => [c.id, c])), [inventory]);
  const deckCards = deckIds.map((id) => byId.get(id)).filter(Boolean);
  const slots = Array.from({ length: DECK_SIZE }, (_, i) => deckCards[i] || null);

  const collection = useMemo(
    () => [...inventory].sort((a, b) => (b.rarity || 0) - (a.rarity || 0)),
    [inventory]
  );

  const totalAtk = deckCards.reduce((sum, c) => sum + getValue(c), 0);
  const isFull = deckCards.length >= DECK_SIZE;
  const ready = deckCards.length === DECK_SIZE;

  const addCard = async (card) => {
    if (deckIds.includes(card.id) || isFull) return;
    try { await toggleDeckCard?.(card.id); setSaveError(''); } catch (err) { setSaveError(err.message); }
  };
  const removeCard = async (card) => {
    try { await toggleDeckCard?.(card.id); setSaveError(''); } catch (err) { setSaveError(err.message); }
  };
  const saveDeck = async () => {
    setSaving(true); setSaveError('');
    try { await activateDeck?.(); navigate('/lobby'); } catch (err) { setSaveError(err.message || 'Gagal mengaktifkan deck.'); } finally { setSaving(false); }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col lg:overflow-hidden text-white" style={{ background: C.bg }}>
      <style>{`
        .dv-scroll { scrollbar-width: thin; scrollbar-color: #2A2E3E transparent; }
        .dv-scroll::-webkit-scrollbar { width: 6px; }
        .dv-scroll::-webkit-scrollbar-thumb { background: #2A2E3E; }
      `}</style>
      <Navbar />

      <main className="flex-1 lg:min-h-0 w-full max-w-[1240px] mx-auto px-6 lg:px-8 py-8 flex flex-col">
        {/* ===== Header ===== */}
        <section className="shrink-0 flex flex-col md:flex-row md:items-end md:justify-between gap-5 mb-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase" style={{ color: C.cyan, fontFamily: FONT_MONO }}>
              // Deck aktif
            </p>
            <h1 className="mt-1 text-4xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              Main Deck
            </h1>
          </div>

          <div className="flex items-center gap-5 flex-wrap">
            <span className="text-sm" style={{ fontFamily: FONT_MONO, color: C.text }}>
              SLOT <span style={{ color: C.cyan }}>{deckCards.length}/{DECK_SIZE}</span>
            </span>
            <span className="text-sm" style={{ fontFamily: FONT_MONO, color: C.text }}>
              TOTAL ATK <span style={{ color: C.yellow }}>{totalAtk}</span>
            </span>
            <button
              onClick={saveDeck}
              disabled={!ready || saving}
              title={ready ? '' : `Pasang ${DECK_SIZE - deckCards.length} kartu lagi`}
              className="px-6 py-3.5 text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
              style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
            >
              {saving ? 'MENYIMPAN...' : 'Simpan & Battle'}
            </button>
          </div>
        </section>

        {saveError && <p role="alert" className="mb-3 text-sm text-[#FF6B6B]">{saveError}</p>}

        {/* ===== Slot deck ===== */}
        <section className="shrink-0 p-6" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {slots.map((card, i) => (
              <div key={i}>
                <p className="text-[11px] tracking-[0.15em] mb-2 text-center" style={{ color: card ? C.text : C.muted, fontFamily: FONT_MONO }}>
                  SLOT {i + 1}
                </p>

                {card ? (
                  <button onClick={() => removeCard(card)} className="group relative w-full h-[212px] cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF4D7A]" title="Klik untuk melepas">
                    <Spotlight color={RARITY[card.rarity] || RARITY[3]} glow className="h-full">
                      <CardFace card={card} size="lg" />
                    </Spotlight>
                    <span
                      className="absolute inset-[2px] z-20 flex items-center justify-center text-xs font-bold tracking-[0.2em] opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ background: 'rgba(8,9,15,0.75)', color: C.red, fontFamily: FONT_MONO }}
                    >
                      × LEPAS
                    </span>
                  </button>
                ) : (
                  <div
                    className="w-full h-[212px] flex flex-col items-center justify-center text-center"
                    style={{ border: `2px dashed ${C.border}` }}
                  >
                    <span className="text-2xl" style={{ color: C.muted }}>+</span>
                    <p className="mt-1 text-sm" style={{ color: C.muted }}>Slot kosong</p>
                    <p className="text-sm" style={{ color: C.muted }}>Pilih kartu di bawah</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ===== Koleksi ===== */}
        <section className="mt-6 flex flex-col lg:flex-1 lg:min-h-0">
          <div className="shrink-0 flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-3">
            <h2 className="text-base tracking-[0.15em] uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.muted }}>
              Koleksi Kartu
            </h2>
            <p className="text-sm" style={{ color: isFull ? C.yellow : C.muted }}>
              {isFull ? 'Deck penuh · klik slot untuk melepas kartu' : 'Klik kartu untuk memasang · klik slot untuk melepas'}
            </p>
          </div>

          <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto dv-scroll lg:pr-2 pt-1.5 grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-10 gap-3 content-start">
            {collection.map((card) => {
              const inDeck = deckIds.includes(card.id);
              const disabled = inDeck || isFull;
              const color = RARITY[card.rarity] || RARITY[3];
              return (
                <button
                  key={card.id}
                  onClick={() => addCard(card)}
                  disabled={disabled}
                  title={inDeck ? 'Sudah terpasang di deck' : isFull ? 'Deck penuh' : 'Pasang ke deck'}
                  className="h-[146px] text-left transition-all duration-200 enabled:cursor-pointer enabled:hover:-translate-y-1 disabled:cursor-not-allowed"
                  style={{ opacity: inDeck ? 0.3 : isFull ? 0.6 : 1 }}
                >
                  <Spotlight color={color} active={!disabled} className="h-full">
                    <CardFace card={card} size="sm" />
                  </Spotlight>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}