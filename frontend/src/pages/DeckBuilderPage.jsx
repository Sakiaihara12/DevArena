import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, DeckRow, GameCard, Panel } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { COLORS, RARITY } from '../components/ui/theme';

// Deck Builder v2: pilih kartu dari koleksi, susun 15 kartu, lalu simpan sebagai deck aktif.
// Catatan: deck aktif tidak bisa diubah langsung. Perubahan pertama membuat "draft" (salinan),
// lalu "Simpan deck" mengaktifkan draft itu (logika ini ada di GameContext).

const DECK_SIZE = 15;
const PAGE_SIZE = 10;

const EFFECT_FILTERS = [
  ['damage', 'DMG', COLORS.pink],
  ['shield', 'SHIELD', COLORS.cyan],
  ['heal', 'HEAL', COLORS.green],
];

function FilterChip({ active, color, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer rounded-[10px] border-2 px-3.5 py-2 font-display text-sm font-bold ${active ? 'border-da-ink bg-da-cyan text-da-ink shadow-pop-sm' : 'border-da-line bg-da-panel-2'}`}
      style={!active && color ? { color } : undefined}
    >
      {children}
    </button>
  );
}

export default function DeckBuilderPage() {
  const navigate = useNavigate();
  const { inventory = [], deckIds = [], decks = [], activeDeckId, toggleDeckCard, clearDeck, activateDeck, discardDraft, refreshDecks } = useGame();

  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState(0);
  const [effect, setEffect] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => { refreshDecks?.().catch(() => {}); }, [refreshDecks]);

  const byId = useMemo(() => new Map(inventory.map((c) => [c.id, c])), [inventory]);
  const deckCards = deckIds.map((id) => byId.get(id)).filter(Boolean)
    .sort((a, b) => (a.cost - b.cost) || (b.rarity - a.rarity));
  const count = deckCards.length;
  const ready = count === DECK_SIZE;
  const locked = busy || saving || clearing || discarding;
  const editing = decks.find((d) => Number(d.id) === Number(activeDeckId));
  const isDraft = editing && !editing.is_active;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inventory
      .filter((c) => (!q || c.name.toLowerCase().includes(q)) && (!rarity || c.rarity === rarity) && (!effect || c.effect_type === effect))
      .sort((a, b) => (b.rarity - a.rarity) || (b.attack - a.attack));
  }, [inventory, query, rarity, effect]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const ramCounts = [1, 2, 3].map((n) => deckCards.filter((c) => (n === 3 ? c.cost >= 3 : c.cost === n)).length);
  const ramMax = Math.max(1, ...ramCounts);

  const toggle = async (id) => {
    if (locked) return;
    setBusy(true);
    setSaved(false);
    try {
      await toggleDeckCard(id);
      setError('');
    } catch (err) {
      setError(err.message || 'Gagal mengubah deck.');
    } finally {
      setBusy(false);
    }
  };

  // Kosongkan: semua kartu dilepas sekaligus lewat clearDeck (1 request + refresh), bukan satu per satu
  const clear = async () => {
    if (locked || count === 0) return;
    setClearing(true);
    setError('');
    setSaved(false);
    try {
      await clearDeck();
    } catch (err) {
      setError(err.message || 'Gagal mengosongkan deck.');
    } finally {
      setClearing(false);
    }
  };

  const save = async () => {
    if (!ready || locked) return;
    setSaving(true);
    setError('');
    try {
      await activateDeck();
      setSaved(true);
    } catch (err) {
      setError(err.message || 'Gagal menyimpan deck.');
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    if (!isDraft || locked) return;
    setDiscarding(true);
    setError('');
    setSaved(false);
    try {
      await discardDraft();
    } catch (err) {
      setError(err.message || 'Gagal membatalkan perubahan.');
    } finally {
      setDiscarding(false);
    }
  };

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto grid grid-cols-1 max-w-[1440px] items-start gap-6 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-20 lg:py-10">
        {/* ===== Koleksi ===== */}
        <section className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-sm text-da-cyan">// pilih kartu untuk deck</p>
              <h1 className="font-display text-4xl font-extrabold leading-tight sm:text-[40px]">Deck Builder</h1>
            </div>
            <label className="flex w-full items-center gap-2 rounded-[12px] border-2 border-da-line bg-da-inset px-3 focus-within:border-da-cyan sm:w-[260px]">
              <span className="font-mono text-sm text-da-cyan" aria-hidden>/</span>
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                placeholder="cari kartu..."
                className="h-11 min-w-0 flex-1 bg-transparent font-mono text-sm text-da-text outline-none placeholder:text-da-faint"
                aria-label="Cari kartu"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[[0, 'Semua'], [5, '5★'], [4, '4★'], [3, '3★']].map(([r, label]) => (
              <FilterChip key={r} active={rarity === r} color={r ? RARITY[r].color : null} onClick={() => { setRarity(r); setPage(1); }}>{label}</FilterChip>
            ))}
            <span className="mx-1 h-6 w-0.5 bg-da-line" aria-hidden />
            {EFFECT_FILTERS.map(([key, label, color]) => (
              <FilterChip key={key} active={effect === key} color={color} onClick={() => { setEffect(effect === key ? '' : key); setPage(1); }}>{label}</FilterChip>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="rounded-[14px] border-2 border-dashed border-da-line py-12 text-center font-body text-da-dim">Tidak ada kartu yang cocok.</p>
          ) : (
            <div className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-5 sm:grid-cols-3 xl:grid-cols-5">
              {visible.map((card) => {
                const inDeck = deckIds.includes(card.id);
                return (
                  <div key={card.id} className="flex flex-col items-center gap-2">
                    <div className="relative">
                      <GameCard card={card} size="xs" style={{ fontSize: 9.4, opacity: inDeck ? 0.4 : 1 }} />
                      {inDeck && (
                        <span className="absolute inset-x-[-6px] top-[38%] flex items-center justify-center gap-1 border-y-3 border-da-ink bg-da-cyan py-1.5 font-display text-sm font-extrabold text-da-ink">
                          ✓ DI DECK
                        </span>
                      )}
                    </div>
                    {inDeck ? (
                      <button type="button" onClick={() => toggle(card.id)} disabled={locked} className="h-8 cursor-pointer font-mono text-[11px] text-da-dim hover:text-da-pink disabled:cursor-wait">
                        sudah di deck · lepas
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggle(card.id)}
                        disabled={locked || count >= DECK_SIZE}
                        className="h-8 w-full cursor-pointer rounded-[8px] border-2 border-da-line bg-da-panel-2 font-display text-sm font-bold text-da-cyan hover:border-da-cyan disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        + Tambah
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center gap-3 font-mono text-xs text-da-muted">
              <button type="button" onClick={() => setPage(Math.max(1, current - 1))} disabled={current === 1} className="cursor-pointer px-1 text-base disabled:opacity-30" aria-label="Halaman sebelumnya">‹</button>
              halaman {current} / {totalPages}
              <button type="button" onClick={() => setPage(Math.min(totalPages, current + 1))} disabled={current === totalPages} className="cursor-pointer px-1 text-base disabled:opacity-30" aria-label="Halaman berikutnya">›</button>
            </div>
          )}
        </section>

        {/* ===== Deck ===== */}
        <aside className="lg:sticky lg:top-6">
          <Panel className="flex flex-col gap-4 rounded-[22px] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold">{editing?.name?.replace(' (Draft)', '') || 'Main Deck'}</h2>
              <span className="rounded-[8px] border-2 border-da-line bg-da-inset px-2 py-1 font-mono text-[11px] text-da-muted">
                {isDraft ? 'draft · belum disimpan' : 'deck aktif'}
              </span>
            </div>

            <div className="flex flex-col gap-2 rounded-[14px] border-2 border-da-ink bg-da-inset px-4 py-3">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-2xl font-extrabold">
                  <span className={ready ? 'text-da-green' : 'text-da-yellow'}>{count}</span> / {DECK_SIZE} kartu
                </span>
                <span className="font-mono text-xs" style={{ color: ready ? COLORS.green : COLORS.yellow }}>
                  {ready ? 'lengkap ✓' : count > DECK_SIZE ? `lebih ${count - DECK_SIZE}` : `kurang ${DECK_SIZE - count}`}
                </span>
              </div>
              <div className="flex gap-1" aria-hidden>
                {Array.from({ length: DECK_SIZE }, (_, i) => (
                  <span key={i} className="h-2.5 flex-1 rounded-[3px]" style={{ background: i < count ? COLORS.yellow : COLORS.line }} />
                ))}
              </div>
              <p className="font-mono text-[10px] text-da-green">✓ tanpa kartu kembar · wajib {DECK_SIZE} kartu</p>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-body text-sm font-bold text-da-text">Sebaran RAM</p>
                <p className="font-mono text-[10px] text-da-dim">biaya kartu di deck</p>
              </div>
              <div className="flex h-[64px] items-end gap-2 sm:gap-3">
                {ramCounts.map((n, i) => (
                  <div key={i} className="flex w-9 flex-col items-center gap-1">
                    <span className="font-mono text-[10px] text-da-text">{n}</span>
                    <span className="w-full rounded-t-[4px] border-2 border-da-ink bg-da-cyan transition-[height] duration-300" style={{ height: Math.max(4, (n / ramMax) * 36) }} />
                    <span className="font-mono text-[9px] text-da-dim">{i + 1}{i === 2 ? '+' : ''} RAM</span>
                  </div>
                ))}
              </div>
            </div>

            <ul className="flex max-h-[360px] flex-col gap-2 overflow-y-auto pr-1">
              {deckCards.length === 0 && <li className="py-6 text-center font-body text-sm text-da-dim">Deck kosong. Tambahkan kartu dari koleksi.</li>}
              {deckCards.map((card) => (
                <li key={card.id}><DeckRow card={card} onRemove={locked ? undefined : () => toggle(card.id)} /></li>
              ))}
            </ul>

            {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 font-body text-sm text-da-pink">{error}</p>}
            {saved && (
              <div role="status" className="da-pop-in flex items-center justify-between gap-2 rounded-[10px] border-2 border-da-green px-3 py-2">
                <span className="font-body text-sm text-da-green">Deck aktif tersimpan!</span>
                <Button size="sm" onClick={() => navigate('/lobby')}>Ke Lobby →</Button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-[auto_minmax(0,1fr)]">
              <Button variant="ghost" size="lg" className="text-base" onClick={clear} disabled={locked || count === 0}>
                {clearing ? 'Melepas...' : 'Kosongkan'}
              </Button>
              <Button variant="cta" size="lg" className="text-base" onClick={save} disabled={!ready || locked || !isDraft}>
                {saving ? 'Menyimpan...' : !isDraft && ready ? 'Tersimpan ✓' : 'Simpan deck'}
              </Button>
            </div>
            {isDraft && (
              <button
                type="button"
                onClick={discard}
                disabled={locked}
                className="cursor-pointer self-center font-body text-sm font-bold text-da-muted underline-offset-4 hover:text-da-pink hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                {discarding ? 'Membatalkan...' : 'Batalkan perubahan (kembali ke deck aktif)'}
              </button>
            )}
          </Panel>
        </aside>
      </main>
    </ArenaBackground>
  );
}
