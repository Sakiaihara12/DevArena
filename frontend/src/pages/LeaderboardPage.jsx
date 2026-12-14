import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Avatar, Button, Chip, Panel, isAdminPlayer } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { COLORS, avatarColor } from '../components/ui/theme';

// Leaderboard v2: peringkat PvP (match lawan bot tidak dihitung).

const PODIUM = [
  // order: di HP urut #1, #2, #3 dari atas; mulai sm tampil sebagai podium #2 · #1 · #3
  { rank: 1, color: '#f5b700', label: 'JUARA 1', height: 'order-1 sm:order-2 sm:mt-0' },
  { rank: 2, color: '#c0c7d6', label: 'JUARA 2', height: 'order-2 sm:order-1 sm:mt-8' },
  { rank: 3, color: '#d08a4e', label: 'JUARA 3', height: 'order-3 sm:mt-12' },
];
const rankColor = (rank) => PODIUM.find((p) => p.rank === rank)?.color || COLORS.dim;

function PodiumCard({ slot, player, isMe }) {
  return (
    <Panel
      className={`flex min-w-0 flex-1 flex-col items-center gap-2 rounded-[20px] p-4 text-center sm:gap-3 sm:p-5 ${slot.height}`}
      style={{ borderColor: slot.color, boxShadow: slot.rank === 1 ? `0 0 34px ${slot.color}44, 0 7px 0 0 ${COLORS.ink}` : undefined }}
    >
      <span className="font-mono text-[11px] font-bold tracking-[0.15em]" style={{ color: slot.color }}>{slot.label}</span>
      {player ? (
        <>
          <Avatar name={player.name} src={player.avatar_url} color={isMe ? COLORS.cyan : slot.color} size={64} />
          <p className="max-w-full truncate font-display text-xl font-extrabold">{player.name}{isMe && <span className="text-da-cyan"> (kamu)</span>}</p>
          <div className="flex flex-wrap justify-center gap-3 font-mono text-xs">
            <span className="text-da-cyan">{player.wins} menang</span>
            <span className="text-da-muted">{player.win_rate}% WR</span>
            <span className="text-da-dim">{player.matches_played} match</span>
          </div>
        </>
      ) : (
        <p className="py-3 font-body text-sm text-da-dim sm:py-8">Belum ada pemain</p>
      )}
      <span className="font-display text-4xl font-extrabold sm:text-5xl" style={{ color: slot.color, textShadow: `0 4px 0 ${COLORS.ink}` }}>#{slot.rank}</span>
    </Panel>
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
    setLoading(true);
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
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto flex max-w-[1100px] flex-col gap-6 px-4 py-8 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-sm text-da-cyan">// peringkat PvP</p>
            <h1 className="font-display text-[40px] font-extrabold leading-tight">Leaderboard</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Chip>{isAdminPlayer(user) ? 'akun admin tidak ikut peringkat' : 'match lawan bot tidak dihitung'}</Chip>
            <Button variant="ghost" size="sm" onClick={load} disabled={loading}>Refresh</Button>
          </div>
        </div>

        {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

        {loading && players.length === 0 ? (
          <p className="py-16 text-center font-mono text-sm text-da-cyan">memuat peringkat...</p>
        ) : (
          <>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              {[PODIUM[1], PODIUM[0], PODIUM[2]].map((slot) => {
                const player = players[slot.rank - 1];
                return <PodiumCard key={slot.rank} slot={slot} player={player} isMe={player?.user_id === myId} />;
              })}
            </div>

            <Panel className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border-da-cyan px-5 py-4">
              <div>
                <p className="font-mono text-[11px] text-da-dim">// posisi kamu</p>
                {me ? (
                  <p className="font-display text-2xl font-extrabold text-da-cyan">
                    #{me.rank} <span className="block font-mono text-sm font-normal text-da-text sm:inline">{me.wins} menang · {me.losses} kalah · {me.win_rate}% WR</span>
                  </p>
                ) : (
                  <p className="font-body text-sm">Kamu belum masuk peringkat. Menangkan match PvP untuk naik!</p>
                )}
              </div>
              <Button variant="cta" onClick={() => navigate('/lobby', { state: { mode: 'pvp' } })}>Main PvP →</Button>
            </Panel>

            <Panel flat className="overflow-x-auto rounded-[18px] p-2 sm:p-4">
              <table className="w-full border-separate border-spacing-y-1.5 text-left">
                <thead>
                  <tr className="font-mono text-[10px] uppercase tracking-[0.08em] text-da-dim">
                    {[['Rank'], ['Pemain'], ['Menang'], ['Kalah', true], ['Match', true], ['Win rate']].map(([h, wideOnly]) => (
                      <th key={h} className={`px-2 py-2 font-bold sm:px-3 ${wideOnly ? 'hidden sm:table-cell' : ''}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {players.length === 0 && (
                    <tr><td colSpan={6} className="py-10 text-center font-body text-sm text-da-dim">Belum ada match PvP yang selesai.</td></tr>
                  )}
                  {players.map((p, i) => {
                    const mine = p.user_id === myId;
                    return (
                      <tr key={p.user_id} className={mine ? 'bg-da-cyan/10' : i % 2 === 0 ? 'bg-da-inset' : 'bg-da-panel-2/40'}>
                        <td className="rounded-l-[10px] px-2 py-2.5 font-display sm:px-3 text-base font-extrabold" style={{ color: rankColor(p.rank) }}>#{p.rank}</td>
                        <td className="max-w-0 px-2 sm:px-3">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Avatar name={p.name} src={p.avatar_url} size={30} color={mine ? COLORS.cyan : avatarColor(i)} />
                            <span className={`truncate font-body text-sm font-bold ${mine ? 'text-da-cyan' : ''}`}>{p.name}{mine && ' (kamu)'}</span>
                          </span>
                        </td>
                        <td className="px-2 font-mono text-sm font-bold text-da-green sm:px-3">{p.wins}</td>
                        <td className="hidden px-3 font-mono text-sm font-bold text-da-pink sm:table-cell">{p.losses}</td>
                        <td className="hidden px-3 font-mono text-sm text-da-muted sm:table-cell">{p.matches_played}</td>
                        <td className="rounded-r-[10px] px-2 sm:px-3">
                          <span className="flex items-center gap-2">
                            <span className="hidden h-2 w-20 overflow-hidden rounded-full bg-da-panel-2 sm:block"><span className="block h-full rounded-full bg-da-cyan" style={{ width: `${p.win_rate}%` }} /></span>
                            <span className="font-mono text-xs">{p.win_rate}%</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          </>
        )}
      </main>
    </ArenaBackground>
  );
}
