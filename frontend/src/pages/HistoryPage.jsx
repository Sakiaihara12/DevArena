import React, { useEffect } from 'react';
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
  green: '#4ADE80',
};
const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

// ===== Helper: dukung format lama ('WIN' / '+150 BITS') & format baru =====
const isWin = (m) => m?.won === true || String(m?.result || '').toLowerCase() === 'win';
const goldOf = (m) => {
  if (typeof m?.reward === 'number') return m.reward;
  const n = parseInt(String(m?.reward ?? '').replace(/[^\d]/g, ''), 10);
  return Number.isNaN(n) ? 0 : n;
};
const triviaOf = (m) => (m?.totalTrivia != null ? `${m.correct ?? 0}/${m.totalTrivia}` : m?.critRate ?? '—');

// Waktu relatif dari createdAt (fallback ke m.date)
function timeAgo(m) {
  if (!m?.createdAt) return m?.date || '—';
  const then = new Date(m.createdAt);
  const diffMin = Math.floor((Date.now() - then.getTime()) / 60000);
  if (diffMin < 5) return 'Baru saja';
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(then)) / 86400000);
  if (days <= 0) return 'Hari ini';
  if (days === 1) return 'Kemarin';
  if (days < 7) return `${days} hari lalu`;
  return then.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function Stat({ label, value, color = C.text }) {
  return (
    <div className="px-3 py-3" style={{ border: `1px solid ${C.border}` }}>
      <p className="text-[10px] tracking-[0.15em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>{label}</p>
      <p className="mt-1.5 text-2xl" style={{ color, fontFamily: FONT_MONO }}>{value}</p>
    </div>
  );
}

function ResultBadge({ win }) {
  const color = win ? C.cyan : C.red;
  return (
    <span
      className="inline-block w-[61px] text-center text-[10px] py-1 tracking-[0.15em] font-bold"
      style={{ border: `1px solid ${color}`, color, fontFamily: FONT_MONO }}
    >
      {win ? 'MENANG' : 'KALAH'}
    </span>
  );
}

// ===== Panel hasil match terakhir =====
function LastMatchPanel({ match, playerName, onReplay, onDashboard }) {
  const win = isWin(match);
  const accent = win ? C.cyan : C.red;
  const turns = match.turns ?? 0;
  const maxHp = match.maxHp ?? 100;

  // hitung kategori salah: { SQL: 1, React: 2 }
  const wrong = (match.wrongCategories || []).reduce((acc, k) => ({ ...acc, [k]: (acc[k] || 0) + 1 }), {});
  const wrongList = Object.entries(wrong);

  return (
    <div
      className="p-7 lg:max-h-full lg:overflow-y-auto dv-scroll"
      style={{ background: C.panel, border: `1px solid ${accent}`, boxShadow: `0 0 40px ${accent}22` }}
    >
      <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>
        // Match selesai · Mode {match.mode || '—'}
      </p>
      <h2 className="mt-2 text-5xl font-bold uppercase leading-none" style={{ fontFamily: FONT_DISPLAY, color: accent }}>
        {win ? 'Victory' : 'Defeat'}
      </h2>
      <p className="mt-3 text-[15px]" style={{ color: C.text }}>
        {match.player || playerName} {win ? 'mengalahkan' : 'dikalahkan oleh'} {match.opponent} dalam {turns} turn
      </p>

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <Stat label="Jawaban Benar" value={triviaOf(match)} />
        <Stat label="Total Damage" value={match.totalDamage ?? '—'} />
        <Stat label="HP Tersisa" value={match.hpLeft != null ? `${match.hpLeft}/${maxHp}` : '—'} color={C.cyan} />
        <Stat label="Hadiah" value={`+${goldOf(match)} G`} color={C.yellow} />
      </div>

      <p className="mt-6 text-[10px] tracking-[0.15em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>
        Kategori yang perlu diulang
      </p>
      {wrongList.length === 0 ? (
        <p className="mt-2 text-sm" style={{ color: C.green }}>Semua jawaban benar — mantap!</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {wrongList.map(([cat, n]) => (
            <li key={cat} className="flex items-center gap-2.5 text-sm" style={{ color: C.text }}>
              <span
                className="px-2 py-0.5 text-[11px] font-bold"
                style={{ background: C.green, color: '#05070E', fontFamily: FONT_MONO }}
              >
                {cat}
              </span>
              {n} soal salah
            </li>
          ))}
        </ul>
      )}

      <div className="mt-7 flex gap-2.5">
        <button
          onClick={onReplay}
          className="flex-1 px-5 py-3 text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-all hover:opacity-90 active:scale-[0.98]"
          style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
        >
          Main Lagi
        </button>
        <button
          onClick={onDashboard}
          className="flex-1 px-5 py-3 text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-all hover:bg-[#00F0FF]/10 active:scale-[0.98]"
          style={{ border: `1px solid ${C.cyan}`, color: C.cyan, fontFamily: FONT_DISPLAY }}
        >
          Dashboard
        </button>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const game = useGame();
  useEffect(() => { game.refreshHistory?.().catch((err) => console.error(err)); }, [game.refreshHistory]);
  const user = game.user || {};
  const history = game.history || game.matchHistory || [];
  const lastMatch = game.lastMatch || history[0] || null;

  const wins = history.filter(isWin).length;
  const losses = history.length - wins;
  const playerName = user.username || user.name || 'Player';

  return (
    <div className="min-h-screen lg:h-screen flex flex-col lg:overflow-hidden text-white" style={{ background: C.bg }}>
      <style>{`
        .dv-scroll { scrollbar-width: thin; scrollbar-color: #2A2E3E transparent; }
        .dv-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .dv-scroll::-webkit-scrollbar-thumb { background: #2A2E3E; }
      `}</style>
      <Navbar />

      <main className="flex-1 lg:min-h-0 w-full max-w-[1240px] mx-auto px-6 lg:px-8 py-8">
        <div className={`grid grid-cols-1 gap-6 items-start lg:h-full lg:min-h-0 ${lastMatch ? 'lg:grid-cols-[366px_1fr]' : ''}`}>
          {lastMatch && (
            <LastMatchPanel
              match={lastMatch}
              playerName={playerName}
              onReplay={() => navigate('/lobby')}
              onDashboard={() => navigate('/dashboard')}
            />
          )}

          <section className="flex flex-col lg:max-h-full lg:min-h-0">
            <div className="shrink-0 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-4">
              <h1 className="text-2xl font-bold uppercase tracking-wide" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
                Riwayat Pertandingan
              </h1>
              <p className="text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                {history.length} match · {wins} menang · {losses} kalah
              </p>
            </div>

            <div className="overflow-auto lg:min-h-0 dv-scroll" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
              <table className="w-full min-w-[640px] text-left">
                <thead>
                  <tr className="sticky top-0 z-10" style={{ background: C.panel, boxShadow: `inset 0 -1px 0 ${C.border}` }}>
                    {['Hasil', 'Lawan', 'Mode', 'Room', 'Trivia', 'Gold', 'Waktu'].map((h) => (
                      <th
                        key={h}
                        className="px-3 py-3 text-[10px] font-normal tracking-[0.15em] uppercase"
                        style={{ color: C.muted, fontFamily: FONT_MONO }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-10 text-center text-sm" style={{ color: C.dim }}>
                        Belum ada pertandingan.{' '}
                        <button onClick={() => navigate('/lobby')} className="underline cursor-pointer" style={{ color: C.cyan }}>
                          Main sekarang
                        </button>
                      </td>
                    </tr>
                  )}
                  {history.map((m, i) => (
                    <tr
                      key={m.id ?? i}
                      className="transition-colors hover:bg-white/[0.03]"
                      style={{ borderBottom: i < history.length - 1 ? `1px solid ${C.border}` : 'none' }}
                    >
                      <td className="px-3 py-3"><ResultBadge win={isWin(m)} /></td>
                      <td className="px-3 py-3 text-sm" style={{ color: C.text }}>{m.opponent}</td>
                      <td className="px-3 py-3 text-xs uppercase" style={{ color: C.text, fontFamily: FONT_MONO }}>{m.mode || '—'}</td>
                      <td className="px-3 py-3 text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>{m.roomCode || m.id || '—'}</td>
                      <td className="px-3 py-3 text-xs" style={{ color: C.text, fontFamily: FONT_MONO }}>{triviaOf(m)}</td>
                      <td className="px-3 py-3 text-xs font-bold" style={{ color: C.yellow, fontFamily: FONT_MONO }}>+{goldOf(m)} G</td>
                      <td className="px-3 py-3 text-sm" style={{ color: C.muted }}>{timeAgo(m)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}