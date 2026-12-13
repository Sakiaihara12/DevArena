import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, Chip, Panel, Tag } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { COLORS } from '../components/ui/theme';

// Halaman "Hasil Match & Riwayat" v2.
// Kiri: ringkasan match yang dipilih (default: match terakhir). Kanan: tabel riwayat.

const FILTERS = [
  { kind: '', label: 'Semua' },
  { kind: 'bot', label: 'vs Bot' },
  { kind: 'pvp', label: 'PvP 1v1' },
  { kind: 'ffa', label: 'FFA' },
  { kind: 'team', label: '2v2' },
];

const KIND_LABEL = { bot: 'vs Bot', pvp: 'PvP 1v1', ffa: 'FFA', team: 'Tim 2v2' };

function timeAgo(value) {
  if (!value) return '–';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 172800) return 'kemarin';
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari lalu`;
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function opponentLabel(match) {
  const names = match.opponents || [];
  if (match.kind === 'ffa') return 'Free-For-All';
  if (match.kind === 'team') return names.length ? `Tim ${names.join(' & ')}` : 'Tim lawan';
  return names[0] || 'Lawan';
}

function ResultBadge({ match }) {
  if (match.kind === 'ffa' && match.placement && !match.is_winner) {
    return <Tag color={COLORS.yellow} outlined className="w-20 justify-center">#{match.placement} / {match.players?.length || 4}</Tag>;
  }
  return match.is_winner
    ? <Tag color={COLORS.green} outlined className="w-20 justify-center">MENANG</Tag>
    : <Tag color={COLORS.pink} outlined className="w-20 justify-center">KALAH</Tag>;
}

function StatBox({ label, value, color }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col rounded-[14px] border-2 border-da-line bg-da-inset px-3.5 pb-3 pt-2.5">
      <span className="font-mono text-[11px] font-bold text-da-dim">{label}</span>
      <span className="font-display text-[22px] font-extrabold leading-8 sm:text-[26px]" style={{ color }}>{value}</span>
    </div>
  );
}

function MatchSummary({ match, userName, onPlay, onHome }) {
  if (!match) {
    return (
      <Panel className="flex flex-col items-center justify-center gap-4 rounded-[24px] p-8 text-center lg:min-h-[640px]">
        <p className="font-display text-3xl font-extrabold">Belum ada match</p>
        <p className="font-body text-da-muted">Main satu match dulu, hasilnya akan tampil di sini.</p>
        <Button variant="cta" onClick={onPlay}>Main sekarang</Button>
      </Panel>
    );
  }

  const won = match.is_winner;
  const stats = match.stats || {};
  const accuracy = stats.trivia_total ? Math.round((stats.trivia_correct / stats.trivia_total) * 100) : 0;
  const opponent = opponentLabel(match);
  const title = won ? 'VICTORY!' : match.kind === 'ffa' && match.placement ? `#${match.placement}` : 'DEFEAT';
  const subtitle = won
    ? match.kind === 'ffa' ? `Kamu bertahan sampai akhir. Kerja bagus, ${userName}!` : `HP ${opponent} habis. Kerja bagus, ${userName}!`
    : match.kind === 'ffa' ? 'Hampir! Tetap jawab trivia untuk serangan kritikal.' : 'HP-mu habis. Coba lagi, kamu pasti bisa!';

  return (
    <Panel className="relative flex flex-col items-center gap-[18px] overflow-hidden rounded-[24px] px-6 pb-7 pt-6 shadow-[0_10px_0_0_#0a0c1a] sm:px-7 lg:min-h-[640px]">
      {/* sinar di belakang judul */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[-190px] size-[620px] -translate-x-1/2"
        style={{
          background: `repeating-conic-gradient(from 0deg, ${won ? 'rgba(255,210,63,0.07)' : 'rgba(255,77,141,0.06)'} 0deg 9deg, transparent 9deg 18deg)`,
          maskImage: 'radial-gradient(circle, #000 0 40%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(circle, #000 0 40%, transparent 70%)',
        }}
      />

      <Chip className="relative bg-da-inset">{KIND_LABEL[match.kind] || 'Match'} · {match.turns ?? 0} giliran</Chip>
      <h2
        className="da-pop-in relative font-display text-[52px] font-extrabold leading-[62px] sm:text-[72px] sm:leading-[76px]"
        style={{ color: won ? COLORS.yellow : COLORS.pink, textShadow: `0 7px 0 ${COLORS.ink}` }}
      >
        {title}
      </h2>
      <p className="relative text-center font-body text-base font-bold text-da-text">{subtitle}</p>

      <div className="relative flex rotate-2 items-center gap-3 rounded-[18px] border-3 border-da-ink bg-da-yellow py-3 pl-[18px] pr-[22px] shadow-pop">
        <span className="size-[34px] shrink-0 rounded-full border-3 border-da-ink" style={{ background: 'radial-gradient(circle at 35% 35%, #fff9 0 18%, #f5b700 20%)' }} aria-hidden />
        <span className="flex flex-col">
          <span className="font-display text-[28px] font-extrabold leading-8 text-[#1a1300]">+{match.reward ?? 0} Gold</span>
          <span className="font-mono text-[11px] font-medium text-[#4a3a00]">{won ? 'hadiah menang' : 'hadiah ikut main'}</span>
        </span>
      </div>

      <div className="relative flex w-full flex-col gap-3">
        <div className="flex gap-3">
          <StatBox label="Trivia benar" value={`${stats.trivia_correct ?? 0} / ${stats.trivia_total ?? 0}`} color={COLORS.green} />
          <StatBox label="Total damage" value={stats.damage ?? 0} color={COLORS.pink} />
        </div>
        <div className="flex gap-3">
          <StatBox label="HP tersisa" value={`${stats.hp_left ?? 0} / 100`} color={COLORS.cyan} />
          <StatBox label="Kartu dimainkan" value={stats.cards_played ?? 0} color={COLORS.text} />
        </div>
      </div>

      <div className="relative flex w-full flex-col gap-1.5">
        <div className="flex justify-between text-[13px] font-bold">
          <span className="font-body text-da-text">Akurasi trivia</span>
          <span className="font-mono text-da-green">{accuracy}%</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full border-2 border-da-ink bg-da-inset">
          <div className="h-full rounded-full bg-da-green transition-[width] duration-700" style={{ width: `${accuracy}%` }} />
        </div>
      </div>

      <div className="flex-1" />

      <div className="relative grid w-full grid-cols-2 gap-3">
        <Button variant="cta" size="lg" className="text-[17px] sm:text-[19px]" onClick={onPlay}>Main lagi</Button>
        <button
          type="button"
          onClick={onHome}
          className="min-h-[60px] cursor-pointer rounded-[14px] border-3 border-da-ink bg-da-panel-2 font-display text-[17px] font-extrabold sm:text-[19px] text-da-text shadow-[0_5px_0_0_#0a0c1a] transition-transform active:translate-y-[3px] active:shadow-[0_2px_0_0_#0a0c1a]"
        >
          Ke Home
        </button>
      </div>
    </Panel>
  );
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const { user, apiRequest } = useGame();
  const [kind, setKind] = useState('');
  const [matches, setMatches] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [summary, setSummary] = useState(null);

  const load = useCallback(async (nextKind, nextPage) => {
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ page: String(nextPage) });
      if (nextKind) query.set('kind', nextKind);
      const payload = await apiRequest(`/matches/history?${query}`);
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setMatches((old) => (nextPage === 1 ? rows : [...old, ...rows]));
      setPage(payload?.current_page ?? nextPage);
      setLastPage(payload?.last_page ?? 1);
      if (nextPage === 1) setSelectedId((old) => old ?? rows[0]?.room_code ?? null);
    } catch (err) {
      setError(err.message || 'Gagal memuat riwayat');
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => { load(kind, 1); }, [kind, load]);

  useEffect(() => {
    apiRequest('/profile').then((p) => setSummary(p?.data?.stats ?? null)).catch(() => {});
  }, [apiRequest]);

  const selected = matches.find((m) => m.room_code === selectedId) || matches[0] || null;
  const summaryRef = useRef(null);

  // Di layar kecil ringkasan ada di atas daftar: setelah memilih match, gulir ke ringkasannya
  const selectMatch = (roomCode) => {
    setSelectedId(roomCode);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto grid grid-cols-1 max-w-[1440px] items-start gap-6 px-4 py-8 lg:grid-cols-[440px_minmax(0,1fr)] lg:px-20 lg:py-10">
        <div ref={summaryRef} className="scroll-mt-4">
          <MatchSummary
            match={selected}
            userName={user?.name || user?.username || 'Player'}
            onPlay={() => navigate('/lobby')}
            onHome={() => navigate('/dashboard')}
          />
        </div>

        <Panel className="flex min-w-0 flex-col gap-4 rounded-[24px] px-4 py-6 sm:px-7 lg:min-h-[640px]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-da-cyan">// git log --matches</p>
              <h1 className="font-display text-2xl font-extrabold leading-tight sm:text-[28px]">Riwayat pertandingan</h1>
            </div>
            {summary && (
              <div className="flex flex-wrap gap-2">
                <Chip className="bg-da-inset">{summary.matches_played} match</Chip>
                <Chip className="bg-da-inset !text-da-green">{summary.wins} menang</Chip>
                <Chip className="bg-da-inset !text-da-pink">{summary.losses} kalah</Chip>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter mode">
            {FILTERS.map((f) => {
              const active = kind === f.kind;
              return (
                <button
                  key={f.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => { setSelectedId(null); setKind(f.kind); }}
                  className={[
                    'cursor-pointer rounded-[10px] border-2 px-3 py-2 font-display text-sm font-bold transition-colors sm:px-4',
                    active ? 'border-da-ink bg-da-cyan text-da-ink shadow-pop-sm' : 'border-da-line bg-da-panel-2 text-da-text hover:border-da-cyan',
                  ].join(' ')}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

          {/* Layar kecil: tiap match jadi kartu ringkas */}
          <div className="flex flex-col gap-2.5 md:hidden">
            {!loading && matches.length === 0 && (
              <p className="rounded-[12px] border-2 border-dashed border-da-line py-10 text-center font-body text-sm text-da-dim">
                Belum ada match di kategori ini.
              </p>
            )}
            {matches.map((m) => {
              const active = selected?.room_code === m.room_code;
              return (
                <button
                  key={m.room_code}
                  type="button"
                  onClick={() => selectMatch(m.room_code)}
                  className={[
                    'flex cursor-pointer flex-col gap-2 rounded-[12px] border-2 px-3 py-2.5 text-left transition-colors',
                    active ? 'border-da-cyan bg-da-panel-2' : 'border-da-line bg-da-panel hover:border-da-muted',
                  ].join(' ')}
                  aria-pressed={active}
                >
                  <span className="flex items-center justify-between gap-2">
                    <ResultBadge match={m} />
                    <span className="font-mono text-[11px] text-da-dim">{timeAgo(m.finished_at)}</span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate font-body text-[15px] font-bold text-da-text" title={(m.opponents || []).join(', ')}>{opponentLabel(m)}</span>
                    <span className="shrink-0 font-mono text-xs font-medium text-da-muted">{KIND_LABEL[m.kind] || m.mode}</span>
                  </span>
                  <span className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs font-bold">
                    <span className="text-da-green">trivia {m.stats?.trivia_correct ?? 0}/{m.stats?.trivia_total ?? 0}</span>
                    <span className="text-da-pink">dmg {m.stats?.damage ?? 0}</span>
                    <span className="text-da-yellow">+{m.reward ?? 0} G</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto pb-2 md:block">
            <div className="flex min-w-[720px] flex-col gap-3.5">
              <div className="grid grid-cols-[96px_1fr_110px_80px_84px_80px_110px] px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-da-dim">
                <span>Hasil</span><span>Lawan</span><span>Mode</span><span>Trivia</span><span>Damage</span><span>Gold</span><span>Waktu</span>
              </div>

              {!loading && matches.length === 0 && (
                <p className="rounded-[12px] border-2 border-dashed border-da-line py-10 text-center font-body text-sm text-da-dim">
                  Belum ada match di kategori ini.
                </p>
              )}

              {matches.map((m) => {
                const active = selected?.room_code === m.room_code;
                return (
                  <button
                    key={m.room_code}
                    type="button"
                    onClick={() => selectMatch(m.room_code)}
                    className={[
                      'grid cursor-pointer grid-cols-[96px_1fr_110px_80px_84px_80px_110px] items-center rounded-[12px] border-2 px-3 py-[9px] text-left transition-colors',
                      active ? 'border-da-cyan bg-da-panel-2' : 'border-da-line bg-da-panel hover:border-da-muted',
                    ].join(' ')}
                    aria-pressed={active}
                  >
                    <span><ResultBadge match={m} /></span>
                    <span className="truncate pr-3 font-body text-[15px] font-bold text-da-text" title={(m.opponents || []).join(', ')}>{opponentLabel(m)}</span>
                    <span className="font-mono text-xs font-medium text-da-muted">{KIND_LABEL[m.kind] || m.mode}</span>
                    <span className="font-mono text-[13px] font-bold text-da-green">{m.stats?.trivia_correct ?? 0}/{m.stats?.trivia_total ?? 0}</span>
                    <span className="font-mono text-[13px] font-bold text-da-pink">{m.stats?.damage ?? 0}</span>
                    <span className="font-mono text-[13px] font-bold text-da-yellow">+{m.reward ?? 0} G</span>
                    <span className="font-mono text-xs text-da-dim">{timeAgo(m.finished_at)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {loading && <p className="font-mono text-xs text-da-cyan">memuat...</p>}
          {!loading && page < lastPage && (
            <button type="button" onClick={() => load(kind, page + 1)} className="cursor-pointer self-start font-mono text-xs text-da-cyan hover:underline">
              muat lebih banyak ↓
            </button>
          )}
        </Panel>
      </main>
    </ArenaBackground>
  );
}
