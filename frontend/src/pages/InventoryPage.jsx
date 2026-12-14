import React, { useEffect, useMemo, useState } from 'react';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, Chip, GameCard, Panel, Tag } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { playSfx } from '../components/BackgroundMusic';
import { COLORS, RARITY, effectInfo } from '../components/ui/theme';

// Inventory & Upgrade v2: grid koleksi + panel detail/upgrade kartu yang dipilih.

const SORTS = {
  rarity: { label: 'rarity', fn: (a, b) => (b.rarity - a.rarity) || (b.attack - a.attack) },
  level: { label: 'level', fn: (a, b) => (b.level - a.level) || (b.rarity - a.rarity) },
  attack: { label: 'attack', fn: (a, b) => b.attack - a.attack },
  name: { label: 'nama', fn: (a, b) => a.name.localeCompare(b.name) },
};

function StatRow({ label, from, to }) {
  return (
    <div className="flex items-center justify-between font-body text-sm">
      <span className="text-da-muted">{label}</span>
      <span className="font-mono font-bold text-da-text">
        {from}
        {to !== undefined && to !== from && <span className="text-da-green"> → {to}</span>}
        {to !== undefined && to === from && <span className="text-da-faint"> → {to}</span>}
      </span>
    </div>
  );
}

function UpgradePanel({ card, gold, onUpgrade, busy, message }) {
  if (!card) {
    return (
      <Panel className="flex flex-col items-center justify-center gap-2 rounded-[22px] p-8 text-center lg:min-h-[640px]">
        <p className="font-display text-xl font-extrabold">Pilih kartu</p>
        <p className="font-body text-sm text-da-muted">Klik kartu di koleksi untuk melihat detail dan upgrade.</p>
      </Panel>
    );
  }

  const next = card.next_upgrade;
  const color = RARITY[card.rarity]?.color || COLORS.cyan;
  const enoughGold = next ? gold >= next.gold_cost : false;
  const enoughDup = next ? card.duplicates >= next.duplicates_needed : false;

  return (
    <Panel className="flex flex-col gap-4 rounded-[22px] p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold">Detail & Upgrade</h2>
        <span className="font-mono text-[11px] text-da-cyan">dipilih</span>
      </div>

      <div
        className="flex h-[230px] items-center justify-center overflow-hidden rounded-[16px] border-2 border-da-line"
        style={{ background: `radial-gradient(circle at 50% 50%, ${color}40, ${COLORS.inset} 65%)` }}
      >
        <div className="da-pop-in" key={`${card.id}-${card.level}`}>
          <GameCard card={card} size="xs" style={{ fontSize: 9.5 }} />
        </div>
      </div>

      <div>
        <h3 className="flex items-center gap-2 font-display text-2xl font-extrabold">
          {card.name}
          <Tag color={color} outlined className="text-[10px]">{card.rarity}★</Tag>
        </h3>
        <p className="font-body text-sm text-da-muted">{card.description || `Kartu ${effectInfo(card.effect_type).label.toLowerCase()}.`}</p>
      </div>

      <div className="flex flex-col gap-2 rounded-[14px] border-2 border-da-line bg-da-inset px-4 py-3">
        <StatRow label="Level" from={card.level} to={next?.level} />
        <StatRow label={effectInfo(card.effect_type).label} from={card.attack} to={next?.attack} />
        <StatRow label="Biaya RAM" from={card.cost} to={next ? card.cost : undefined} />
      </div>

      {next?.is_free ? (
        <>
          <p className="rounded-[12px] border-2 border-da-yellow bg-da-inset px-3 py-2 font-body text-sm text-da-yellow">
            Akun admin: upgrade tanpa gold dan tanpa duplikat.
          </p>
          <Button variant="cta" size="lg" className="text-base" onClick={() => onUpgrade('gold')} disabled={busy}>
            Upgrade · Gratis
          </Button>
        </>
      ) : next ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[12px] border-2 border-da-line bg-da-inset px-3 py-2">
              <p className="font-mono text-[10px] text-da-dim">Gold</p>
              <p className="font-mono text-sm font-bold" style={{ color: enoughGold ? COLORS.yellow : COLORS.pink }}>
                {gold.toLocaleString('id-ID')} / {next.gold_cost.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-[12px] border-2 border-da-line bg-da-inset px-3 py-2">
              <p className="font-mono text-[10px] text-da-dim">Duplikat</p>
              <p className="font-mono text-sm font-bold" style={{ color: enoughDup ? COLORS.green : COLORS.pink }}>
                {card.duplicates} / {next.duplicates_needed}
              </p>
            </div>
          </div>
          <Button variant="cta" size="lg" className="text-base" onClick={() => onUpgrade('gold')} disabled={busy || !enoughGold}>
            Upgrade · {next.gold_cost.toLocaleString('id-ID')} gold
          </Button>
          <button
            type="button"
            onClick={() => onUpgrade('duplicate')}
            disabled={busy || !enoughDup}
            className="min-h-[52px] cursor-pointer rounded-[14px] border-3 border-da-ink bg-da-panel-2 font-display text-base font-extrabold text-da-text shadow-pop transition-transform active:translate-y-[4px] active:shadow-[0_2px_0_0_#0a0c1a] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Upgrade · {next.duplicates_needed} duplikat
          </button>
        </>
      ) : (
        <div className="rounded-[14px] border-3 border-da-ink bg-da-yellow px-4 py-3 text-center font-display text-lg font-extrabold text-[#1a1300] shadow-pop-sm">
          Level maksimal ★
        </div>
      )}

      {message && (
        <p role="status" className={`da-pop-in rounded-[10px] border-2 px-3 py-2 font-body text-sm ${message.ok ? 'border-da-green text-da-green' : 'border-da-pink text-da-pink'}`}>
          {message.text}
        </p>
      )}
    </Panel>
  );
}

export default function InventoryPage() {
  const { user, inventory = [], upgradeCard, refreshInventory } = useGame();
  const [rarity, setRarity] = useState(0);
  const [sort, setSort] = useState('rarity');
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => { refreshInventory?.().catch(() => {}); }, [refreshInventory]);

  const cards = useMemo(
    () => inventory.filter((c) => !rarity || c.rarity === rarity).sort(SORTS[sort].fn),
    [inventory, rarity, sort],
  );
  const selected = inventory.find((c) => c.id === selectedId) || cards[0] || null;
  const gold = Number(user?.gold ?? user?.bits ?? 0);

  const onUpgrade = async (method) => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      await upgradeCard(selected.id, method);
      playSfx('level-up');
      setMessage({ ok: true, text: `${selected.name} naik ke Lv.${selected.level + 1}!` });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto grid grid-cols-1 max-w-[1440px] items-start gap-6 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-20 lg:py-10">
        <section className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-sm text-da-cyan">// koleksi kartu</p>
              <h1 className="flex items-center gap-3 font-display text-[40px] font-extrabold leading-tight">
                Inventory <Chip className="bg-da-inset">{inventory.length} kartu</Chip>
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[[0, 'Semua'], [5, '5★'], [4, '4★'], [3, '3★']].map(([r, label]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarity(r)}
                  aria-pressed={rarity === r}
                  className={`cursor-pointer rounded-[10px] border-2 px-4 py-2 font-display text-sm font-bold ${rarity === r ? 'border-da-ink bg-da-cyan text-da-ink shadow-pop-sm' : 'border-da-line bg-da-panel-2'}`}
                  style={rarity !== r && r ? { color: RARITY[r].color } : undefined}
                >
                  {label}
                </button>
              ))}
              <label className="flex items-center gap-1 rounded-[10px] border-2 border-da-line bg-da-panel-2 px-3 py-2 font-mono text-xs text-da-muted">
                urut:
                <select value={sort} onChange={(e) => setSort(e.target.value)} className="cursor-pointer bg-transparent font-mono text-xs text-da-text outline-none">
                  {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key} className="bg-da-panel">{s.label}</option>)}
                </select>
              </label>
            </div>
          </div>

          {cards.length === 0 ? (
            <p className="rounded-[14px] border-2 border-dashed border-da-line py-12 text-center font-body text-da-dim">Belum ada kartu di filter ini.</p>
          ) : (
            <div className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-5">
              {cards.map((card) => {
                const active = selected?.id === card.id;
                return (
                  <div key={card.id} className="flex flex-col items-center gap-2">
                    <GameCard card={card} size="xs" style={{ fontSize: 9.4 }} interactive selected={active} onClick={() => { setSelectedId(card.id); setMessage(null); }} />
                    <div className="flex items-center gap-2">
                      <Tag color={active ? COLORS.cyan : COLORS.panel2} textColor={active ? COLORS.ink : COLORS.text} className="text-[10px]">Lv.{card.level}</Tag>
                      <span className={`font-mono text-[11px] ${card.duplicates ? 'text-da-yellow' : 'text-da-faint'}`}>
                        {card.duplicates ? `×${card.duplicates} duplikat` : 'tanpa duplikat'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg:sticky lg:top-6">
          <UpgradePanel card={selected} gold={gold} onUpgrade={onUpgrade} busy={busy} message={message} />
        </aside>
      </main>
    </ArenaBackground>
  );
}
