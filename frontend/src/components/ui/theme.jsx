// Konstanta UI v2 yang dipakai bersama oleh komponen dan halaman.

export const COLORS = {
  bg: '#12162e',
  panel: '#1a1e3a',
  panel2: '#232849',
  inset: '#0f1226',
  line: '#2e3460',
  ink: '#0a0c1a',
  text: '#eef1ff',
  muted: '#a7aed6',
  dim: '#8a90b8',
  faint: '#5e6590',
  cyan: '#22d3ee',
  pink: '#ff4d8d',
  yellow: '#ffd23f',
  green: '#4ade80',
};

export const RARITY = {
  3: { color: '#3b82f6', label: '3★' },
  4: { color: '#a855f7', label: '4★' },
  5: { color: '#f5b700', label: '5★' },
};

export const rarityColor = (rarity) => (RARITY[rarity] || RARITY[3]).color;

// Label efek kartu: warna latar badge + teks singkat
export const EFFECT = {
  damage: { color: COLORS.pink, short: 'DMG', label: 'Damage' },
  shield: { color: COLORS.cyan, short: 'SHIELD', label: 'Shield' },
  heal: { color: COLORS.green, short: 'HEAL', label: 'Heal' },
};

export const effectInfo = (type) => EFFECT[type] || EFFECT.damage;

// Warna badge kategori soal trivia
export const CATEGORY = {
  HTML: '#fb923c',
  CSS: '#60a5fa',
  JavaScript: '#ffd23f',
  React: '#22d3ee',
  Laravel: '#ff6b6b',
  SQL: '#4ade80',
};

export const categoryColor = (category) => CATEGORY[category] || COLORS.muted;

// Simbol kode untuk "art" kartu. Kartu dari server belum punya gambar,
// jadi simbolnya dipilih tetap berdasarkan nama kartu (nama sama = simbol sama).
const GLYPHS = ['</>', '{ }', '>_', '=>', '@', '#', '[ ]', '( )', '&&', '::', '$', '!='];

export function cardGlyph(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return GLYPHS[hash % GLYPHS.length];
}

// "NeoCoder" → "NC", "Byte Runner" → "BR", "Glitch_07" → "G7", "Bintang" → "BI"
export function initials(name = '') {
  const words = name.trim().split(/[\s_-]+/).filter(Boolean);
  if (words.length === 0) return '??';
  if (words.length > 1) {
    const second = words[1];
    const pick = /^\d+$/.test(second) ? second.slice(-1) : second[0];
    return (words[0][0] + pick).toUpperCase();
  }
  const word = words[0];
  const capital = word.slice(1).match(/[A-Z0-9]/);
  return (word[0] + (capital ? capital[0] : word[1] || '')).toUpperCase();
}

// Warna avatar: kamu = cyan, lawan bergantian
const AVATAR_COLORS = [COLORS.pink, '#a855f7', COLORS.yellow, COLORS.green, '#fb923c'];

export function avatarColor(index = 0, isMe = false) {
  if (isMe) return COLORS.cyan;
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}
