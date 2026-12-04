
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useGame } from '../context/GameContext';

// ===== Design tokens =====
const C = {
  bg: '#131630',
  panel: '#1b1e3b',
  card: '#242748',
  inner: '#0f1126',
  ink: '#0a0b18',
  line: '#323663',
  text: '#eef0ff',
  muted: '#a3a8d0',
  dim: '#6b709c',
  cyan: '#22d3ee',
  yellow: '#ffd23f',
  green: '#4ade80',
  pink: '#ff4f93',
};

const HEAD = "'Baloo 2', sans-serif";
const BODY = "'Nunito', sans-serif";
const MONO = "'JetBrains Mono', monospace";

const RARITY = {
  5: '#f5b50a',
  4: '#a855f7',
  3: '#3b82f6',
};

const TYPE_COLOR = {
  DMG: C.pink,
  SHIELD: C.cyan,
  HEAL: C.green,
};

const DECK_SIZE = 15;
const PAGE_SIZE = 10;

const getValue = (c) =>
  c.value ?? c.power ?? c.atk ?? c.attack ?? 0;

const getType = (c) =>
  (c.type || 'DMG').toUpperCase();

const getCost = (c) =>
  c.cost ?? c.ram ?? c.ramCost ?? 1;

const getColor = (c) =>
  RARITY[c.rarity] || RARITY[3];

const box = (extra = {}) => ({
  border: `2px solid ${C.ink}`,
  boxShadow: `0 4px 0 ${C.ink}`,
  ...extra,
});

// ===== Komponen kartu =====
function TypeTag({ card }) {
  const type = getType(card);

  return (
    <span
      style={{
        display: 'inline-block',
        whiteSpace: 'nowrap',
        background: TYPE_COLOR[type] || C.pink,
        color: C.ink,
        borderRadius: 5,
        padding: '2px 7px',
        fontFamily: MONO,
        fontWeight: 700,
        fontSize: 10,
      }}
    >
      {type} {getValue(card)}
    </span>
  );
}

function Cost({ card }) {
  return (
    <span
      title="Biaya RAM"
      style={{
        width: 22,
        height: 22,
        flexShrink: 0,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        background: C.cyan,
        color: C.ink,
        fontFamily: MONO,
        fontWeight: 700,
        fontSize: 11,
      }}
    >
      {getCost(card)}
    </span>
  );
}

// ===== Kartu koleksi =====
function CollectionCard({ card, inDeck, disabled, onAdd }) {
  const color = getColor(card);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <button
        type="button"
        className="dk-card"
        onClick={onAdd}
        disabled={disabled}
        aria-label={`Tambah ${card.name}`}
        style={box({
          position: 'relative',
          flex: 1,
          minHeight: 206,
          display: 'flex',
          flexDirection: 'column',
          textAlign: 'left',
          padding: 9,
          borderRadius: 12,
          background: C.panel,
          color: C.text,
          width: '100%',
        })}
      >
        <span
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            opacity: inDeck ? 0.45 : 1,
          }}
        >
          <span
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Cost card={card} />
            <span style={{ color, fontSize: 12 }}>
              {'★'.repeat(card.rarity || 3)}
            </span>
          </span>

          <span
            style={{
              height: 90,
              margin: '8px 0',
              display: 'grid',
              placeItems: 'center',
              borderRadius: 9,
              border: `2px solid ${color}`,
              background: `${color}30`,
              color,
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 30,
              overflow: 'hidden',
            }}
          >
            {card.icon || '</>'}
          </span>

          <span
            style={{
              fontFamily: HEAD,
              fontWeight: 700,
              fontSize: 15,
              lineHeight: 1.2,
              marginBottom: 6,
            }}
          >
            {card.name}
          </span>

          <span>
            <TypeTag card={card} />
          </span>
        </span>

        {inDeck && (
          <span
            style={{
              position: 'absolute',
              left: -2,
              right: -2,
              top: 72,
              padding: '4px 0',
              textAlign: 'center',
              background: C.cyan,
              color: C.ink,
              border: `2px solid ${C.ink}`,
              fontFamily: HEAD,
              fontWeight: 800,
            }}
          >
            ✓ DI DECK
          </span>
        )}
      </button>

      {inDeck ? (
        <span
          style={{
            height: 30,
            textAlign: 'center',
            lineHeight: '30px',
            color: C.dim,
            fontFamily: MONO,
            fontSize: 12,
          }}
        >
          sudah di deck
        </span>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          disabled={disabled}
          style={box({
            height: 30,
            borderRadius: 8,
            background: C.card,
            color: C.cyan,
            fontFamily: HEAD,
            fontWeight: 700,
            fontSize: 13,
          })}
        >
          + Tambah
        </button>
      )}
    </div>
  );
}

// ===== Slot kartu deck =====
function DeckSlot({ card, index, disabled, onRemove }) {
  const color = card ? getColor(card) : C.line;

  return (
    <button
      type="button"
      disabled={!card || disabled}
      onClick={onRemove}
      title={card ? `Klik untuk melepas ${card.name}` : 'Slot kosong'}
      aria-label={card ? `Lepas ${card.name} dari slot ${index + 1}` : `Slot ${index + 1} kosong`}
      style={{
        minWidth: 0,
        minHeight: 94,
        padding: 6,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        borderRadius: 9,
        border: `2px ${card ? 'solid' : 'dashed'} ${color}`,
        background: card ? C.inner : 'transparent',
        color: C.text,
        cursor: card && !disabled ? 'pointer' : 'default',
        opacity: card ? 1 : 0.6,
      }}
    >
      <span
        style={{
          fontFamily: MONO,
          fontSize: 9,
          color: C.dim,
        }}
      >
        SLOT {index + 1}
      </span>

      {card ? (
        <>
          <span
            style={{
              color,
              fontFamily: MONO,
              fontWeight: 700,
              fontSize: 20,
            }}
          >
            {card.icon || '</>'}
          </span>

          <span
            style={{
              width: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              textAlign: 'center',
              fontSize: 10,
              fontWeight: 800,
            }}
          >
            {card.name}
          </span>

          <span style={{ fontFamily: MONO, fontSize: 9, color: C.muted }}>
            {getCost(card)} RAM · {getValue(card)}
          </span>
        </>
      ) : (
        <>
          <span style={{ fontSize: 19, color: C.dim }}>+</span>
          <span style={{ fontSize: 10, color: C.dim }}>Kosong</span>
        </>
      )}
    </button>
  );
}

export default function DeckBuilderPage() {
  const navigate = useNavigate();

  const {
    inventory = [],
    deckIds = [],
    toggleDeckCard,
    activateDeck,
  } = useGame();

  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState(null);
  const [type, setType] = useState(null);
  const [page, setPage] = useState(1);

  const byId = useMemo(
    () => new Map(inventory.map((card) => [card.id, card])),
    [inventory]
  );

  const deckCards = deckIds
    .map((id) => byId.get(id))
    .filter(Boolean);

  const count = deckCards.length;
  const isFull = count >= DECK_SIZE;
  const ready = count === DECK_SIZE;

  const locked = busy || saving || clearing;

  const slots = Array.from(
    { length: DECK_SIZE },
    (_, index) => deckCards[index] || null
  );

  const totalAtk = deckCards.reduce(
    (sum, card) => sum + getValue(card),
    0
  );

  // ===== Filter dan pencarian =====
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return inventory
      .filter((card) =>
        (!q || (card.name || '').toLowerCase().includes(q)) &&
        (!rarity || (card.rarity || 3) === rarity) &&
        (!type || getType(card) === type)
      )
      .sort((a, b) => (b.rarity || 0) - (a.rarity || 0));
  }, [inventory, query, rarity, type]);

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  );

  const current = Math.min(page, totalPages);

  const visible = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE
  );

  // ===== Statistik RAM =====
  const ramCounts = [1, 2, 3].map((n) =>
    deckCards.filter((card) =>
      n === 3 ? getCost(card) >= 3 : getCost(card) === n
    ).length
  );

  const ramMax = Math.max(1, ...ramCounts);

  // ===== Tambah / lepas kartu =====
  const toggle = async (id) => {
    if (locked) return;

    if (!toggleDeckCard) {
      setSaveError('Fungsi deck belum tersedia di GameContext.');
      return;
    }

    setBusy(true);

    try {
      await toggleDeckCard(id);
      setSaveError('');
    } catch (err) {
      setSaveError(err.message || 'Gagal mengubah deck.');
      setClearing(false);
    } finally {
      setBusy(false);
    }
  };

  const addCard = (card) => {
    if (locked || isFull || deckIds.includes(card.id)) return;
    toggle(card.id);
  };

  const removeCard = (card) => {
    if (locked) return;
    toggle(card.id);
  };

  // ===== Kosongkan deck satu per satu =====
  useEffect(() => {
    if (!clearing || busy) return;

    if (deckCards.length === 0) {
      setClearing(false);
      return;
    }

    toggle(deckCards[0].id);
  }, [clearing, busy, deckIds]);

  // ===== Simpan deck =====
  const saveDeck = async () => {
    if (!ready || locked) return;

    if (!activateDeck) {
      setSaveError('Fungsi aktivasi deck belum tersedia di GameContext.');
      return;
    }

    setSaving(true);
    setSaveError('');

    try {
      await activateDeck();
      navigate('/lobby');
    } catch (err) {
      setSaveError(err.message || 'Gagal mengaktifkan deck.');
    } finally {
      setSaving(false);
    }
  };

  // ===== Filter chips =====
  const chip = (label, active, onClick, color) => (
    <button
      key={label}
      type="button"
      aria-pressed={active}
      disabled={locked}
      onClick={() => {
        onClick();
        setPage(1);
      }}
      style={{
        padding: '7px 15px',
        borderRadius: 9,
        border: `2px solid ${active ? C.ink : C.line}`,
        background: active ? color : C.panel,
        color: active ? C.ink : color,
        fontFamily: HEAD,
        fontWeight: 700,
        fontSize: 13,
      }}
    >
      {label}
    </button>
  );

  const pager = (label, aria, target, disabled) => (
    <button
      type="button"
      aria-label={aria}
      disabled={disabled || locked}
      onClick={() => setPage(target)}
      style={{
        background: 'none',
        border: 0,
        color: disabled ? C.dim : C.text,
        fontSize: 20,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {label}
    </button>
  );

  return (
    <div
      style={{
        minHeight: '100vh',
        background: C.bg,
        color: C.text,
        fontFamily: BODY,
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=JetBrains+Mono:wght@500;700&family=Nunito:wght@400;600;800&display=swap');

        .dk, .dk * {
          box-sizing: border-box;
        }

        .dk button {
          cursor: pointer;
        }

        .dk button:disabled {
          cursor: not-allowed;
        }

        .dk button:focus-visible,
        .dk input:focus-visible {
          outline: 3px solid ${C.cyan};
          outline-offset: 2px;
        }

        .dk-card:enabled:hover {
          transform: translateY(-3px);
        }

        .dk-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 390px;
          gap: 28px;
          align-items: start;
        }

        .dk-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 24px 20px;
        }

        .dk-list {
          overflow-y: auto;
          max-height: 340px;
          scrollbar-width: thin;
          scrollbar-color: ${C.line} transparent;
        }

        @media (max-width: 1150px) {
          .dk-layout {
            grid-template-columns: 1fr;
          }

          .dk-side {
            order: -1;
          }
        }

        @media (max-width: 850px) {
          .dk-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 18px;
          }
        }

        @media (max-width: 520px) {
          .dk-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>

      <Navbar />

      <main
        className="dk"
        style={{
          maxWidth: 1328,
          margin: '0 auto',
          padding: '32px 24px',
        }}
      >
        <div className="dk-layout">

          {/* ===== Koleksi kartu ===== */}
          <section>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 16,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: 13,
                    color: C.cyan,
                  }}
                >
                  // pilih kartu untuk deck
                </div>

                <h1
                  style={{
                    margin: 0,
                    fontFamily: HEAD,
                    fontSize: 34,
                    fontWeight: 800,
                  }}
                >
                  Deck Builder
                </h1>
              </div>

              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="/ cari kartu..."
                aria-label="Cari kartu"
                style={{
                  width: 260,
                  maxWidth: '100%',
                  padding: '11px 16px',
                  borderRadius: 11,
                  border: `2px solid ${C.line}`,
                  background: C.inner,
                  color: C.text,
                  fontFamily: MONO,
                  fontSize: 14,
                }}
              />
            </div>

            {/* Filter */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                margin: '22px 0',
              }}
            >
              {chip(
                'Semua',
                !rarity && !type,
                () => {
                  setRarity(null);
                  setType(null);
                },
                C.cyan
              )}

              {[5, 4, 3].map((r) =>
                chip(
                  `${r}★`,
                  rarity === r,
                  () => setRarity(rarity === r ? null : r),
                  RARITY[r]
                )
              )}

              <span
                style={{
                  width: 2,
                  background: C.line,
                }}
              />

              {Object.keys(TYPE_COLOR).map((t) =>
                chip(
                  t,
                  type === t,
                  () => setType(type === t ? null : t),
                  TYPE_COLOR[t]
                )
              )}
            </div>

            {/* Daftar kartu */}
            {visible.length > 0 ? (
              <div className="dk-grid">
                {visible.map((card) => {
                  const inDeck = deckIds.includes(card.id);

                  return (
                    <CollectionCard
                      key={card.id}
                      card={card}
                      inDeck={inDeck}
                      disabled={inDeck || isFull || locked}
                      onAdd={() => addCard(card)}
                    />
                  );
                })}
              </div>
            ) : (
              <p
                style={{
                  color: C.muted,
                  padding: '40px 0',
                }}
              >
                Tidak ada kartu yang cocok.
              </p>
            )}

            {/* Pagination */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginTop: 24,
                fontFamily: MONO,
                fontSize: 13,
                color: C.muted,
              }}
            >
              {pager(
                '‹',
                'Halaman sebelumnya',
                current - 1,
                current === 1
              )}

              halaman {current} / {totalPages}

              {pager(
                '›',
                'Halaman berikutnya',
                current + 1,
                current === totalPages
              )}
            </div>
          </section>

          {/* ===== Panel deck ===== */}
          <aside
            className="dk-side"
            style={box({
              background: C.panel,
              borderRadius: 18,
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            })}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontFamily: HEAD,
                  fontSize: 23,
                }}
              >
                Main Deck
              </h2>

              <span
                style={{
                  fontFamily: MONO,
                  fontSize: 11,
                  color: ready ? C.green : C.yellow,
                }}
              >
                {ready ? 'LENGKAP' : 'BELUM LENGKAP'}
              </span>
            </div>

            {/* Statistik */}
            <div
              style={{
                background: C.inner,
                border: `2px solid ${C.line}`,
                borderRadius: 12,
                padding: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <strong
                  style={{
                    fontFamily: HEAD,
                    fontSize: 19,
                  }}
                >
                  <span style={{ color: C.yellow }}>{count}</span>
                  {' / '}
                  {DECK_SIZE} kartu
                </strong>

                <span
                  style={{
                    fontFamily: MONO,
                    fontSize: 11,
                    color: C.muted,
                  }}
                >
                  ATK: <span style={{ color: C.yellow }}>{totalAtk}</span>
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${DECK_SIZE}, 1fr)`,
                  gap: 3,
                  margin: '9px 0',
                }}
              >
                {Array.from({ length: DECK_SIZE }, (_, i) => (
                  <span
                    key={i}
                    style={{
                      height: 10,
                      borderRadius: 3,
                      background: i < count ? C.yellow : C.card,
                    }}
                  />
                ))}
              </div>

              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 10,
                }}
              >
                <span style={{ color: C.green }}>
                  ✓ tanpa kartu kembar
                </span>
                {'  '}
                <span style={{ color: C.yellow }}>
                  • wajib {DECK_SIZE} kartu
                </span>
              </div>
            </div>

            {/* Slot 1–15 */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <strong style={{ fontSize: 13 }}>
                  Slot kartu
                </strong>

                <span
                  style={{
                    color: C.dim,
                    fontFamily: MONO,
                    fontSize: 10,
                  }}
                >
                  klik kartu untuk melepas
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 7,
                }}
              >
                {slots.map((card, index) => (
                  <DeckSlot
                    key={index}
                    card={card}
                    index={index}
                    disabled={locked}
                    onRemove={() => card && removeCard(card)}
                  />
                ))}
              </div>
            </div>

            {/* Sebaran RAM */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: 13 }}>
                  Sebaran RAM
                </div>

                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: 10,
                    color: C.dim,
                  }}
                >
                  biaya kartu di deck
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'flex-end',
                }}
              >
                {ramCounts.map((n, i) => (
                  <div
                    key={i}
                    style={{
                      textAlign: 'center',
                      fontFamily: MONO,
                      fontSize: 10,
                      color: C.muted,
                    }}
                  >
                    {n}

                    <div
                      style={{
                        width: 28,
                        height: (n / ramMax) * 36 + 3,
                        margin: '3px auto',
                        borderRadius: 4,
                        background: C.cyan,
                      }}
                    />

                    {i === 2 ? '3+' : i + 1} RAM
                  </div>
                ))}
              </div>
            </div>

            {saveError && (
              <p
                role="alert"
                style={{
                  margin: 0,
                  color: C.pink,
                  fontSize: 13,
                }}
              >
                {saveError}
              </p>
            )}

            {/* Tombol aksi */}
            <div
              style={{
                display: 'flex',
                gap: 10,
              }}
            >
              <button
                type="button"
                disabled={locked || count === 0}
                onClick={() => {
                  if (window.confirm('Lepas semua kartu dari deck?')) {
                    setClearing(true);
                  }
                }}
                style={box({
                  padding: '12px 13px',
                  borderRadius: 11,
                  background: C.card,
                  color: C.text,
                  fontFamily: HEAD,
                  fontWeight: 700,
                  fontSize: 13,
                  opacity: count && !locked ? 1 : 0.5,
                })}
              >
                {clearing ? 'Melepas...' : 'Kosongkan'}
              </button>

              <button
                type="button"
                onClick={saveDeck}
                disabled={!ready || locked}
                style={box({
                  flex: 1,
                  borderRadius: 11,
                  background: C.yellow,
                  color: C.ink,
                  fontFamily: HEAD,
                  fontWeight: 800,
                  fontSize: 15,
                  opacity: ready && !locked ? 1 : 0.5,
                })}
              >
                {saving ? 'Menyimpan...' : 'Simpan & Battle'}
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
