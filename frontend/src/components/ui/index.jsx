import React from 'react';
import {
  COLORS,
  rarityColor,
  effectInfo,
  categoryColor,
  cardGlyph,
  initials,
} from './theme';

// Komponen bersama UI v2 · Fun IT. Semua halaman v2 memakai komponen dari file ini.
// Contoh: import { Button, Panel, GameCard } from '../components/ui';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/* ================= Latar halaman ================= */

// Simbol kode yang melayang di latar. Posisinya tetap (tidak diacak) supaya tidak "lompat" tiap render.
// c = warna aksen (tanpa c = garis samar), desktop = hanya tampil di layar lebar.
const BG_GLYPHS = [
  { t: '</>', x: '8%', y: '15%', s: 76, r: -12, c: COLORS.cyan, d: 0 },
  { t: '{ }', x: '90%', y: '12%', s: 66, r: 10, d: 2 },
  { t: '>_', x: '80%', y: '47%', s: 58, r: -6, c: COLORS.yellow, d: 4, desktop: true },
  { t: '=>', x: '7%', y: '58%', s: 62, r: 8, d: 1 },
  { t: '[ ]', x: '44%', y: '88%', s: 54, r: -4, d: 3, desktop: true },
  { t: '&&', x: '88%', y: '82%', s: 60, r: 14, c: COLORS.pink, d: 5 },
  { t: '#', x: '30%', y: '5%', s: 50, r: 18, d: 2.5, desktop: true },
  { t: '::', x: '64%', y: '20%', s: 44, r: -10, d: 6, desktop: true },
  { t: '( )', x: '8%', y: '91%', s: 56, r: -14, d: 3.5 },
  { t: '!=', x: '57%', y: '64%', s: 42, r: 6, d: 1.5, desktop: true },
];

// Latar arena v2: cahaya pink/cyan/ungu yang bergerak pelan, grid "blueprint", dan simbol kode melayang.
// Layer-nya fixed, jadi tetap diam di belakang walaupun halaman di-scroll.
export function ArenaBackground({ children, className }) {
  return (
    <div className={cx('relative min-h-screen overflow-hidden bg-da-bg font-body text-da-text', className)}>
      <div aria-hidden className="da-bg pointer-events-none fixed inset-0 overflow-hidden">
        <div className="da-bg-glow da-bg-glow-pink" />
        <div className="da-bg-glow da-bg-glow-cyan" />
        <div className="da-bg-glow da-bg-glow-violet" />
        <div className="da-bg-grid absolute inset-0" />
        {BG_GLYPHS.map((g) => (
          <span
            key={g.t}
            className={cx('da-bg-glyph absolute font-display font-extrabold leading-none', g.desktop && 'hidden lg:block')}
            style={{
              left: g.x,
              top: g.y,
              fontSize: `clamp(28px, 4.5vw, ${g.s}px)`,
              '--r': `${g.r}deg`,
              '--stroke': g.c ? `${g.c}59` : COLORS.line,
              animationDelay: `-${g.d}s`,
            }}
          >
            {g.t}
          </span>
        ))}
        <div className="da-bg-vignette absolute inset-0" />
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

/* ================= Tombol ================= */

const BUTTON_VARIANTS = {
  // cyan: aksi utama
  primary: 'bg-da-cyan text-da-ink border-3 border-da-ink shadow-pop',
  // kuning: CTA (Akhiri giliran, Summon, Main)
  cta: 'bg-da-yellow text-[#1a1300] border-3 border-da-ink shadow-pop',
  // panel dengan garis: aksi kedua
  ghost: 'bg-da-panel text-da-text border-2 border-da-line hover:border-da-cyan',
  // teks pink: Menyerah, Hapus, Keluar
  danger: 'bg-da-panel text-da-pink border-2 border-da-line hover:border-da-pink',
};

const BUTTON_SIZES = {
  sm: 'min-h-9 px-3 py-1.5 text-sm rounded-[10px]',
  md: 'min-h-11 px-5 py-2 text-base rounded-[12px]',
  lg: 'min-h-[60px] px-6 py-3 text-xl rounded-[16px]',
};

export function Button({ variant = 'primary', size = 'md', className, children, disabled, ...props }) {
  const pops = variant === 'primary' || variant === 'cta';
  return (
    <button
      type="button"
      disabled={disabled}
      className={cx(
        'inline-flex items-center justify-center gap-2 font-display font-extrabold leading-none whitespace-nowrap',
        'cursor-pointer select-none transition-[transform,box-shadow,border-color,filter] duration-100',
        'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-da-cyan',
        pops && 'hover:brightness-105 active:translate-y-[4px] active:shadow-[0_2px_0_0_#0a0c1a]',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        disabled && 'cursor-not-allowed opacity-45 hover:brightness-100 active:translate-y-0',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* ================= Panel & label ================= */

// Panel utama v2: outline tebal + bayangan keras
export function Panel({ as: Root = 'div', className, children, flat = false, ...props }) {
  return (
    <Root
      className={cx(
        'rounded-[18px] bg-da-panel',
        flat ? 'border-2 border-da-line' : 'border-3 border-da-ink shadow-pop-lg',
        className,
      )}
      {...props}
    >
      {children}
    </Root>
  );
}

// Kotak kecil berisi info (mode, room, "kartu terakhir")
export function Chip({ className, children }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-[8px] border-2 border-da-line bg-da-panel px-2.5 py-1 font-mono text-xs font-medium text-da-muted', className)}>
      {children}
    </span>
  );
}

// Label warna solid (DMG 15, ADMIN PANEL, RAM kurang, dipilih)
export function Tag({ color = COLORS.cyan, textColor = COLORS.ink, outlined = false, className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-[6px] px-2 py-[3px] font-mono text-[11px] font-bold leading-none whitespace-nowrap',
        outlined && 'border-2 border-da-ink shadow-pop-sm',
        className,
      )}
      style={{ background: color, color: textColor }}
    >
      {children}
    </span>
  );
}

// Akun pemain ber-role admin (hak akses lebih di halaman pemain, bukan akun dashboard admin)
export const isAdminPlayer = (user) => user?.role === 'admin';

export function AdminBadge({ className }) {
  return (
    <Tag color={COLORS.yellow} outlined className={cx('text-[10px]', className)}>
      <span title="Akun admin: gacha & upgrade gratis, semua hadiah harian terbuka, petunjuk jawaban di battle">ADMIN</span>
    </Tag>
  );
}

export function EffectBadge({ type, value, className }) {
  const info = effectInfo(type);
  return (
    <Tag color={info.color} className={className}>
      {info.short} {value}
    </Tag>
  );
}

export function CategoryBadge({ category, className }) {
  return (
    <Tag color={categoryColor(category)} outlined className={className}>
      {category}
    </Tag>
  );
}

export function Stars({ count = 3, color, className }) {
  return (
    <span className={cx('font-mono leading-none tracking-[0.05em]', className)} style={{ color: color || rarityColor(count) }} aria-label={`${count} bintang`}>
      {'★'.repeat(count)}
    </span>
  );
}

/* ================= Pemain ================= */

export function Avatar({ name, src, color = COLORS.cyan, size = 52, dimmed = false, className }) {
  const [brokenSrc, setBrokenSrc] = React.useState(null); // foto yang gagal dimuat; src baru dicoba lagi
  const showPhoto = src && brokenSrc !== src && !dimmed;

  return (
    <div
      className={cx('flex shrink-0 items-center justify-center overflow-hidden border-3 border-da-ink font-display font-extrabold text-da-ink shadow-pop-sm', className)}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.27),
        fontSize: Math.round(size * 0.36),
        background: dimmed ? COLORS.line : color,
        color: dimmed ? COLORS.dim : COLORS.ink,
      }}
    >
      {showPhoto ? (
        <img src={src} alt={`Foto profil ${name || ''}`} className="size-full object-cover" onError={() => setBrokenSrc(src)} />
      ) : (
        initials(name)
      )}
    </div>
  );
}

// Bar HP bulat: isi HP + potongan cyan untuk shield di ujungnya
export function HpBar({ hp = 0, max = 100, shield = 0, color = COLORS.green, height = 14, className }) {
  const hpPct = Math.max(0, Math.min(100, (hp / max) * 100));
  const shieldPct = Math.max(0, Math.min(100 - hpPct, (shield / max) * 100));

  return (
    <div
      className={cx('relative w-full overflow-hidden rounded-full border-2 border-da-ink bg-da-inset', className)}
      style={{ height }}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={hp}
      aria-label={`HP ${hp} dari ${max}${shield ? `, shield ${shield}` : ''}`}
    >
      <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out" style={{ width: `${hpPct}%`, background: color }} />
      {shieldPct > 0 && (
        <div
          className="absolute inset-y-0 rounded-full transition-[left,width] duration-500 ease-out"
          style={{ left: `calc(${hpPct}% - 2px)`, width: `calc(${shieldPct}% + 2px)`, background: 'rgba(34,211,238,0.85)' }}
        />
      )}
    </div>
  );
}

// Kotak RAM: menyala = RAM tersedia, gelap = sudah terpakai / belum terisi
export function RamPips({ ram = 0, max = 5, className }) {
  return (
    <div className={cx('flex gap-1.5', className)} aria-label={`RAM ${ram} dari ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <div
          key={i}
          className={cx(
            'h-4 flex-1 rounded-[5px] border-2 transition-colors duration-300',
            i < ram ? 'border-da-ink bg-da-cyan' : 'border-da-line bg-da-inset',
          )}
        />
      ))}
    </div>
  );
}

/* ================= Kartu ================= */

// Ukuran kartu memakai satuan em supaya bisa diperbesar/diperkecil lewat satu angka.
// sm = 150×210 (ukuran Figma), md = 172×241 (kartu di tangan), xs = untuk grid kecil.
const CARD_SIZE = { xs: 8, sm: 10, md: 11.5, lg: 13 };

export function GameCard({
  card,
  size = 'sm',
  disabled = false,
  selected = false,
  interactive = false,
  onClick,
  className,
  style,
  children,
}) {
  if (!card) return null;
  const color = rarityColor(card.rarity);
  const Root = onClick ? 'button' : 'div';

  return (
    <Root
      type={onClick ? 'button' : undefined}
      onClick={disabled ? undefined : onClick}
      disabled={onClick ? disabled : undefined}
      className={cx(
        'relative flex flex-col items-start text-left bg-da-panel border-da-ink',
        interactive && !disabled && 'cursor-pointer transition-transform duration-150 hover:-translate-y-[0.8em] hover:scale-[1.04]',
        disabled && 'cursor-not-allowed opacity-45',
        className,
      )}
      style={{
        fontSize: CARD_SIZE[size] || CARD_SIZE.sm,
        width: '15em',
        height: '21em',
        padding: '0.8em',
        gap: '0.6em',
        borderWidth: '0.3em',
        borderRadius: '1.4em',
        boxShadow: selected
          ? `0 0 0 0.3em ${COLORS.cyan}, 0 0.6em 0 0 ${COLORS.ink}`
          : `0 0.6em 0 0 ${COLORS.ink}`,
        ...style,
      }}
      aria-label={`${card.name}, ${card.rarity} bintang, biaya ${card.cost} RAM`}
    >
      <div className="flex w-full items-center justify-between">
        <div
          className="flex items-center justify-center rounded-full bg-da-cyan font-display font-extrabold text-da-ink"
          style={{ width: '2.6em', height: '2.6em', border: `0.2em solid ${COLORS.ink}` }}
          title="Biaya RAM"
        >
          <span style={{ fontSize: '1.5em', lineHeight: 1 }}>{card.cost}</span>
        </div>
        <span style={{ fontSize: '1.15em' }}>
          <Stars count={card.rarity} />
        </span>
      </div>

      <div
        className="flex w-full items-center justify-center font-mono font-bold"
        style={{
          height: '9em',
          borderRadius: '1em',
          border: `0.2em solid ${color}`,
          background: `${color}29`,
          color,
        }}
      >
        <span style={{ fontSize: '3.4em', lineHeight: 1 }}>{cardGlyph(card.name)}</span>
      </div>

      <p className="w-full font-display font-extrabold text-da-text" style={{ fontSize: '1.6em', lineHeight: 1.2 }}>
        {card.name}
      </p>

      <div className="mt-auto flex w-full items-center justify-between">
        <span
          className="inline-flex items-center font-mono font-bold text-da-ink"
          style={{ fontSize: '1.1em', padding: '0.25em 0.7em', borderRadius: '0.55em', background: effectInfo(card.effect_type).color }}
        >
          {effectInfo(card.effect_type).short} {card.attack}
        </span>
        {card.level > 1 && (
          <span className="font-mono font-bold text-da-dim" style={{ fontSize: '1em' }}>Lv.{card.level}</span>
        )}
      </div>

      {children}
    </Root>
  );
}

// Punggung kartu (kartu lawan, tumpukan deck)
export function CardBack({ size = 'sm', faded = false, className, style }) {
  return (
    <div
      className={cx('relative shrink-0 overflow-hidden bg-da-panel-2 border-da-ink', className)}
      style={{
        fontSize: CARD_SIZE[size] ?? size,
        width: '15em',
        height: '21em',
        borderWidth: '0.3em',
        borderRadius: '1.4em',
        boxShadow: `0 0.6em 0 0 ${COLORS.ink}`,
        opacity: faded ? 0.55 : 1,
        ...style,
      }}
      aria-hidden
    >
      <div
        className="absolute flex flex-col items-center justify-center bg-da-inset"
        style={{ inset: '0.6em', borderRadius: '1em', border: '0.2em dashed rgba(34,211,238,0.6)' }}
      >
        <span className="font-display font-extrabold text-da-cyan" style={{ fontSize: '4em', lineHeight: 1 }}>{'</>'}</span>
        <span className="font-mono font-bold text-da-dim" style={{ fontSize: '1.1em', letterSpacing: '0.1em', marginTop: '0.8em' }}>DEVARENA</span>
      </div>
    </div>
  );
}

// Tumpukan kartu + angka jumlah (Draw pile / Discard)
export function CardPile({ count = 0, label, faded = false, highlight = true, className }) {
  const layers = Math.min(3, Math.max(1, count));
  return (
    <div className={cx('flex flex-col items-center gap-1.5', className)}>
      <div className="relative" style={{ width: 104, height: 148 }}>
        {Array.from({ length: layers }, (_, i) => (
          <div key={i} className="absolute" style={{ left: (layers - 1 - i) * 3, top: i * 3 }}>
            <CardBack size={6.2} faded={faded || count === 0} />
          </div>
        ))}
        <span
          className="absolute -top-1.5 right-[-4px] flex h-7 min-w-9 items-center justify-center rounded-full border-2 border-da-ink px-1.5 font-display text-[15px] font-extrabold shadow-pop-sm"
          style={{ background: highlight ? COLORS.cyan : COLORS.panel2, color: highlight ? COLORS.ink : COLORS.text }}
        >
          {count}
        </span>
      </div>
      {label && <span className="font-mono text-xs font-medium text-da-muted">{label}</span>}
    </div>
  );
}

/* ================= Navigasi & daftar ================= */

// Tombol menu besar di Dashboard (Gacha, Deck, Battle, ...)
export function MenuButton({ icon, iconColor = COLORS.pink, title, subtitle, onClick, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex w-full cursor-pointer items-center gap-3.5 rounded-[16px] border-3 border-da-ink bg-da-panel py-4 pl-4 pr-[18px] text-left shadow-pop',
        'transition-transform duration-100 hover:-translate-y-0.5 active:translate-y-[4px] active:shadow-[0_2px_0_0_#0a0c1a]',
        className,
      )}
    >
      <span
        className="flex h-14 min-w-14 shrink-0 items-center justify-center rounded-[12px] border-3 border-da-ink px-2.5 font-mono text-sm font-bold text-da-ink shadow-pop-sm"
        style={{ background: iconColor }}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-[22px] font-extrabold leading-7 text-da-text">{title}</span>
        {subtitle && <span className="truncate font-body text-sm text-da-muted">{subtitle}</span>}
      </span>
      <span className="font-display text-[22px] font-extrabold text-da-dim" aria-hidden>→</span>
    </button>
  );
}

// Satu baris kartu di Deck Builder
export function DeckRow({ card, onRemove, className }) {
  if (!card) return null;
  return (
    <div className={cx('flex items-center gap-2.5 rounded-[10px] border-2 border-da-line bg-da-inset py-1.5 pl-2 pr-3', className)}>
      <span className="h-[22px] w-[5px] shrink-0 rounded-[3px]" style={{ background: rarityColor(card.rarity) }} />
      <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 border-da-ink bg-da-cyan font-display text-xs font-extrabold text-da-ink">
        {card.cost}
      </span>
      <span className="min-w-0 flex-1 truncate font-body text-sm font-bold text-da-text">{card.name}</span>
      <EffectBadge type={card.effect_type} value={card.attack} className="text-[10px]" />
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="cursor-pointer font-display text-lg font-extrabold text-da-faint hover:text-da-pink"
          aria-label={`Lepas ${card.name} dari deck`}
        >
          ×
        </button>
      )}
    </div>
  );
}

// Judul halaman v2: label kecil + judul besar
export function PageTitle({ eyebrow, title, right, className }) {
  return (
    <div className={cx('flex flex-wrap items-end justify-between gap-3', className)}>
      <div>
        {eyebrow && <p className="font-mono text-xs font-bold tracking-[0.1em] text-da-cyan">{eyebrow}</p>}
        <h1 className="font-display text-4xl font-extrabold leading-tight text-da-text">{title}</h1>
      </div>
      {right}
    </div>
  );
}
