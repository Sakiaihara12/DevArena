import React, { useCallback, useEffect, useState } from 'react';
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
  gold: '#F5B700',
  silver: '#C0C7D6',
  bronze: '#D08A4E',
};
const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const PODIUM = [
  { rank: 1, color: C.gold, label: 'JUARA 1' },
  { rank: 2, color: C.silver, label: 'JUARA 2' },
  { rank: 3, color: C.bronze, label: 'JUARA 3' },
];

const rankColor = (rank) => PODIUM.find((p) => p.rank === rank)?.color || C.muted;

// ===== Kartu juara 1–3 =====
function PodiumCard({ player, slot, isMe }) {
  const { color, label } = slot;
  return (
    <div
      className="flex-1 min-w-[180px] p-5 flex flex-col gap-3"
      style={{
        background: C.panel,
        border: `1px solid ${color}`,
        boxShadow: slot.rank === 1 ? `0 0 32px ${color}33` : 'none',
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] tracking-[0.2em] font-bold" style={{ color, fontFamily: FONT_MONO }}>{label}</span>
        <span className="text-3xl font-black leading-none" style={{ color, fontFamily: FONT_DISPLAY }}>#{slot.rank}</span>
      </div>
      {player ? (
        <>
          <p className="text-xl font-bold truncate" style={{ color: C.text }}>
            {player.name} {isMe && <span className="text-xs" style={{ color: C.cyan }}>(KAMU)</span>}
          </p>
          <div className="flex gap-4 text-xs" style={{ fontFamily: FONT_MONO }}>
            <span style={{ color: C.cyan }}>{player.wins} MENANG</span>
            <span style={{ color: C.muted }}>{player.win_rate}% WR</span>
            <span style={{ color: C.dim }}>{player.matches_played} MATCH</span>
          </div>
        </>
      ) : (
        <p className="text-sm" style={{ color: C.dim }}>Belum ada pemain</p>
      )}
    </div>
  );
}

// ===== Posisi pemain yang sedang login =====
function MyRank({ me, onPlay }) {
  return (
    <div
      className="p-5 flex flex-wrap items-center justify-between gap-4"
      style={{ background: C.panel, border: `1px solid ${C.cyan}` }}
    >
      <div>
        <p className="text-[10px] tracking-[0.2em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>// Posisi kamu</p>
        {me ? (
          <p className="mt-1 text-2xl font-bold" style={{ fontFamily: FONT_DISPLAY, color: C.cyan }}>
            #{me.rank}
            <span className="ml-3 text-sm font-normal" style={{ color: C.text, fontFamily: FONT_MONO }}>
              {me.wins} menang · {me.losses} kalah · {me.win_rate}% WR
            </span>
          </p>
        ) : (
          <p className="mt-1 text-sm" style={{ color: C.text }}>Kamu belum masuk peringkat. Menangkan match PvP untuk naik ke leaderboard.</p>
        )}
      </div>
      <button
        onClick={onPlay}
        className="px-5 py-3 text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-all hover:opacity-90 active:scale-[0.98]"
        style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
      >
        Main PvP
      </button>
    </div>
  );
}

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const { apiRequest, user } = useGame();
  const [players, setPlayers] = useState([]);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      const payload = await apiRequest('/leaderboard');
      setPlayers(Array.isArray(payload?.data) ? payload.data : []);
      setMe(payload?.me ?? null);
    } catch (err) {
      setError(err.message || 'Gagal memuat leaderboard');
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => { load(); }, [load]);

  const myId = me?.user_id ?? user?.id;

  return (
    <div className="min-h-screen flex flex-col text-white" style={{ background: C.bg }}>
      <style>{`
        .dv-scroll { scrollbar-width: thin; scrollbar-color: #2A2E3E transparent; }
        .dv-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .dv-scroll::-webkit-scrollbar-thumb { background: #2A2E3E; }
      `}</style>
      <Navbar />

      <main className="flex-1 w-full max-w-[1100px] mx-auto px-6 lg:px-8 py-8 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase" style={{ color: C.cyan, fontFamily: FONT_MONO }}>// Peringkat PvP</p>
            <h1 className="mt-1 text-3xl font-bold uppercase tracking-wide" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              Leaderboard
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>Match lawan bot tidak dihitung</p>
            <button
              onClick={() => { setLoading(true); load(); }}
              className="px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase cursor-pointer hover:bg-[#00F0FF]/10"
              style={{ border: `1px solid ${C.cyan}`, color: C.cyan, fontFamily: FONT_MONO }}
            >
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 text-sm" style={{ border: `1px solid ${C.red}`, color: C.red }}>{error}</div>
        )}

        {loading ? (
          <p className="py-16 text-center text-sm" style={{ color: C.cyan, fontFamily: FONT_MONO }}>MEMUAT PERINGKAT...</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-4">
              {PODIUM.map((slot) => {
                const player = players[slot.rank - 1];
                return <PodiumCard key={slot.rank} slot={slot} player={player} isMe={player && player.user_id === myId} />;
              })}
            </div>

            <MyRank me={me} onPlay={() => navigate('/lobby')} />

            <div className="overflow-x-auto dv-scroll" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
              <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr style={{ boxShadow: `inset 0 -1px 0 ${C.border}` }}>
                    {['Rank', 'Pemain', 'Menang', 'Kalah', 'Match', 'Win Rate'].map((h) => (
                      <th key={h} className="px-4 py-3 text-[10px] font-normal tracking-[0.15em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {players.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm" style={{ color: C.dim }}>
                        Belum ada match PvP yang selesai.
                      </td>
                    </tr>
                  )}
                  {players.map((p, i) => {
                    const mine = p.user_id === myId;
                    return (
                      <tr
                        key={p.user_id}
                        className="transition-colors hover:bg-white/[0.03]"
                        style={{
                          borderBottom: i < players.length - 1 ? `1px solid ${C.border}` : 'none',
                          background: mine ? 'rgba(0,240,255,0.06)' : 'transparent',
                        }}
                      >
                        <td className="px-4 py-3 text-sm font-bold" style={{ color: rankColor(p.rank), fontFamily: FONT_DISPLAY }}>#{p.rank}</td>
                        <td className="px-4 py-3 text-sm" style={{ color: mine ? C.cyan : C.text }}>
                          {p.name} {mine && <span className="text-[10px]" style={{ fontFamily: FONT_MONO }}>(KAMU)</span>}
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: C.cyan, fontFamily: FONT_MONO }}>{p.wins}</td>
                        <td className="px-4 py-3 text-xs" style={{ color: C.red, fontFamily: FONT_MONO }}>{p.losses}</td>
                        <td className="px-4 py-3 text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>{p.matches_played}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5" style={{ background: C.border }}>
                              <div className="h-full" style={{ width: `${p.win_rate}%`, background: C.cyan }} />
                            </div>
                            <span className="text-xs" style={{ color: C.text, fontFamily: FONT_MONO }}>{p.win_rate}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}