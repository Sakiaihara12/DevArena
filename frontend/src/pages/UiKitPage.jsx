import React, { useState } from 'react';
import {
  ArenaBackground,
  Avatar,
  Button,
  CardBack,
  CardPile,
  CategoryBadge,
  Chip,
  DeckRow,
  EffectBadge,
  GameCard,
  HpBar,
  MenuButton,
  PageTitle,
  Panel,
  RamPips,
  Stars,
  Tag,
} from '../components/ui';
import { CATEGORY, COLORS } from '../components/ui/theme';

// Halaman contoh semua komponen UI v2. Buka di /ui-kit untuk mengecek tampilan.
// Data di sini hanya contoh, tidak memanggil API.

const SAMPLE_CARDS = [
  { inventory_id: 1, name: 'Console Log', rarity: 3, cost: 1, effect_type: 'damage', attack: 15, level: 1 },
  { inventory_id: 2, name: 'Try-Catch Guard', rarity: 4, cost: 2, effect_type: 'shield', attack: 20, level: 2 },
  { inventory_id: 3, name: 'Firewall Breaker', rarity: 5, cost: 3, effect_type: 'damage', attack: 40, level: 3 },
  { inventory_id: 4, name: 'Hotfix Patch', rarity: 3, cost: 1, effect_type: 'heal', attack: 15, level: 1 },
];

const SWATCHES = [
  ['bg', COLORS.bg], ['panel', COLORS.panel], ['inset', COLORS.inset], ['garis', COLORS.line],
  ['outline', COLORS.ink], ['teks', COLORS.text], ['teks redup', COLORS.muted], ['cyan', COLORS.cyan],
  ['pink', COLORS.pink], ['kuning', COLORS.yellow], ['hijau', COLORS.green],
];

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-extrabold text-da-text">{title}</h2>
      {children}
    </section>
  );
}

export default function UiKitPage() {
  const [hp, setHp] = useState(82);
  const [ram, setRam] = useState(2);
  const [selected, setSelected] = useState(2);

  return (
    <ArenaBackground>
      <main className="mx-auto flex max-w-[1200px] flex-col gap-12 px-4 py-10 sm:px-8">
        <PageTitle eyebrow="// DESIGN SYSTEM V2" title="UI Kit DevArena" right={<Chip>Fun IT · Baloo 2 · Nunito · JetBrains Mono</Chip>} />

        <Section title="Warna">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {SWATCHES.map(([name, hex]) => (
              <div key={name} className="flex items-center gap-2.5 rounded-[12px] border-2 border-da-line bg-da-panel p-2.5">
                <span className="size-7 shrink-0 rounded-[6px] border border-[#3a4070]" style={{ background: hex }} />
                <span className="min-w-0">
                  <span className="block font-mono text-xs font-bold">{hex.toUpperCase()}</span>
                  <span className="block text-xs text-da-muted">{name}</span>
                </span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Tombol">
          <div className="flex flex-wrap items-center gap-4">
            <Button>Main</Button>
            <Button variant="cta" size="lg">Akhiri giliran →</Button>
            <Button variant="ghost">Batal</Button>
            <Button variant="danger" size="sm">Menyerah</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Section>

        <Section title="Label">
          <div className="flex flex-wrap items-center gap-3">
            <EffectBadge type="damage" value={15} />
            <EffectBadge type="shield" value={20} />
            <EffectBadge type="heal" value={15} />
            {Object.keys(CATEGORY).map((c) => <CategoryBadge key={c} category={c} />)}
            <Tag color={COLORS.pink} outlined>RAM kurang</Tag>
            <Tag color={COLORS.yellow}>ADMIN PANEL</Tag>
            <Chip>PvP 1v1 · room ARN7K2Q</Chip>
            <Stars count={3} /> <Stars count={4} /> <Stars count={5} />
          </div>
        </Section>

        <Section title="Pemain (HP, shield, RAM)">
          <div className="flex flex-wrap gap-6">
            <Panel className="flex w-full max-w-[360px] flex-col gap-3 py-4 pl-[18px] pr-5">
              <div className="flex items-center gap-3">
                <Avatar name="Neo Coder" />
                <div>
                  <p className="font-display text-[19px] font-extrabold leading-6">NeoCoder</p>
                  <p className="font-mono text-xs font-bold text-da-cyan">HP {hp} / 100 · shield 15</p>
                </div>
              </div>
              <HpBar hp={hp} shield={15} />
              <div className="flex items-end justify-between">
                <span className="font-display text-base font-extrabold">RAM {ram} / 5</span>
                <span className="font-mono text-[10px] text-da-dim">sisa hangus di akhir giliran</span>
              </div>
              <RamPips ram={ram} />
            </Panel>

            <Panel className="flex w-full max-w-[520px] items-center gap-[18px] py-3.5 pl-[18px] pr-5">
              <Avatar name="Byte Runner" color={COLORS.pink} size={64} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex justify-between">
                  <span className="font-display text-xl font-extrabold">ByteRunner</span>
                  <span className="font-mono text-[13px] font-bold text-da-pink">HP 64 / 100</span>
                </div>
                <HpBar hp={64} shield={10} color={COLORS.pink} />
                <div className="flex gap-3 font-mono text-[11px] font-medium text-da-muted">
                  <span className="text-da-cyan">shield 10</span><span>tangan 3</span><span>deck 7</span><span>buang 5</span>
                </div>
              </div>
            </Panel>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" variant="ghost" onClick={() => setHp((v) => Math.max(0, v - 18))}>Kena damage −18</Button>
            <Button size="sm" variant="ghost" onClick={() => setHp((v) => Math.min(100, v + 15))}>Heal +15</Button>
            <Button size="sm" variant="ghost" onClick={() => setRam((v) => (v + 1) % 6)}>RAM +1</Button>
          </div>
        </Section>

        <Section title="Kartu (klik untuk pilih)">
          <div className="flex flex-wrap items-end gap-6 pt-4">
            {SAMPLE_CARDS.map((card) => (
              <GameCard
                key={card.inventory_id}
                card={card}
                size="md"
                interactive
                selected={selected === card.inventory_id}
                disabled={card.cost > ram}
                onClick={() => setSelected(card.inventory_id)}
              />
            ))}
          </div>
          <p className="font-mono text-xs text-da-dim">Kartu dengan biaya RAM lebih besar dari RAM sekarang otomatis redup.</p>
          <div className="flex flex-wrap items-end gap-6">
            <GameCard card={SAMPLE_CARDS[2]} size="sm" />
            <GameCard card={SAMPLE_CARDS[1]} size="xs" />
            <CardBack />
            <CardPile count={6} label="Draw pile" />
            <CardPile count={6} label="Discard" faded highlight={false} />
          </div>
        </Section>

        <Section title="Menu & daftar">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <MenuButton icon="rand()" title="Gacha" subtitle="Pity 37/50" />
            <MenuButton icon="[ ]" iconColor={COLORS.cyan} title="Deck" subtitle="15/15 kartu · deck aktif" />
            <DeckRow card={SAMPLE_CARDS[0]} onRemove={() => {}} />
            <DeckRow card={SAMPLE_CARDS[2]} onRemove={() => {}} />
          </div>
        </Section>
      </main>
    </ArenaBackground>
  );
}
