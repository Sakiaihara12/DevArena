import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, GameCard, MenuButton, Panel, Tag } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { playSfx } from '../components/BackgroundMusic';
import { useDailyAutoOpen } from '../components/DailyRewards';
import { COLORS } from '../components/ui/theme';

// Dashboard v2: ringkasan pemain, preview deck aktif, pilih mode, tombol BATTLE!

const MODES = [
  { key: 'bot', title: 'vs AI Bot', sub: 'latihan' },
  { key: 'pvp', title: 'PvP 1v1', sub: 'lawan pemain' },
  { key: 'ffa', title: 'Free-For-All', sub: '3–4 pemain'},
  { key: 'team', title: 'Tim 2v2', sub: '2 lawan 2'},
];

// true kalau layar setidaknya selebar breakpoint sm (640px)
function useIsSmUp() {
  const query = '(min-width: 640px)';
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatch(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return match;
}

function StatTile({ label, value, color = COLORS.text, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[12px] sm:min-w-[96px] border-3 border-da-ink bg-da-panel px-3.5 py-2.5 shadow-pop-sm">
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-da-dim">{label}</span>
      <span className="font-display text-xl font-extrabold leading-6" style={{ color }}>{value}</span>
      {children}
    </div>
  );
}

export default function DashboardPage() {
  useDailyAutoOpen(); // pop-up hadiah harian muncul otomatis kalau belum diklaim
  const navigate = useNavigate();
  const { user, activeDeck = [], apiRequest, startBot, refreshDecks, refreshUser } = useGame();
  const [profile, setProfile] = useState(null);
  const [mode, setMode] = useState('bot');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const smUp = useIsSmUp();

  useEffect(() => {
    apiRequest('/profile').then((p) => setProfile(p?.data ?? null)).catch(() => {});
    refreshUser?.().catch(() => {});
    refreshDecks?.().catch(() => {});
  }, [apiRequest, refreshUser, refreshDecks]);

  const stats = profile?.stats;
  const deckSize = profile?.active_deck?.card_count ?? activeDeck.length;
  const deckReady = deckSize === 15;
  const pity = profile?.gacha;
  const current = profile?.current_match;
  const name = user?.name || user?.username || 'Player';

  // Preview kartu terkuat di deck aktif: 5 kartu, 3 saja di layar HP supaya muat
  const preview = useMemo(
    () => [...activeDeck].sort((a, b) => (b.rarity - a.rarity) || (b.attack - a.attack)).slice(0, smUp ? 5 : 3),
    [activeDeck, smUp],
  );

  const startBattle = async () => {
    setError('');
    if (!deckReady) { navigate('/deck'); return; }
    if (mode !== 'bot') { navigate('/lobby', { state: { mode } }); return; }
    setBusy(true);
    try {
      const res = await startBot();
      const code = res?.room_code || res?.code;
      navigate('/battle', { state: { mode: 'bot', roomCode: code } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const modeLabel = MODES.find((m) => m.key === mode)?.title;

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto flex max-w-[1440px] flex-col gap-8 px-4 py-8 lg:px-20 lg:py-10">
        {/* ===== Sapaan + statistik ===== */}
        <section className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="font-mono text-sm text-da-cyan">// welcome back</p>
            <h1 className="flex flex-wrap items-center gap-3 break-words font-display text-3xl font-extrabold text-da-text sm:text-[40px]">
              Halo, {name}!
              {stats && <span className="-rotate-3"><Tag color={COLORS.yellow} outlined className="text-xs">WR {stats.win_rate}%</Tag></span>}
            </h1>
          </div>
          <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap">
            <StatTile label="Match" value={stats?.matches_played ?? '–'} />
            <StatTile label="Menang" value={stats?.wins ?? '–'} color={COLORS.green} />
            <StatTile label="Koleksi" value={profile ? `${profile.collection.cards_owned} kartu` : '–'} />
            <StatTile label="Pity" value={pity ? `${pity.pity_counter}/${pity.pity_limit}` : '–'} color={COLORS.yellow}>
              {pity && (
                <div className="mt-1 h-1.5 w-full max-w-[86px] overflow-hidden rounded-full bg-da-inset">
                  <div className="h-full rounded-full bg-da-yellow" style={{ width: `${(pity.pity_counter / pity.pity_limit) * 100}%` }} />
                </div>
              )}
            </StatTile>
          </div>
        </section>

        {/* ===== Masih ada match berjalan ===== */}
        {current && (
          <div className="da-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[16px] border-3 border-da-ink bg-da-cyan px-5 py-3 text-da-ink shadow-pop">
            <span className="font-display text-lg font-extrabold">
              {current.status === 'waiting' ? `Room ${current.room_code} masih menunggu lawan` : `Kamu masih di match ${current.room_code}!`}
            </span>
            <Button
              variant="cta"
              size="sm"
              onClick={() => (current.status === 'waiting'
                ? navigate('/lobby', { state: { resumeRoom: current.room_code } })
                : navigate('/battle', { state: { roomCode: current.room_code, mode: current.mode } }))}
            >
              {current.status === 'waiting' ? 'Buka room →' : 'Lanjutkan →'}
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          {/* ===== Deck + mode + BATTLE ===== */}
          <Panel className="flex flex-col gap-6 rounded-[22px] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="font-display text-2xl font-extrabold text-da-text">{profile?.active_deck?.name || 'Main Deck'}</h2>
                <Tag color={deckReady ? COLORS.green : COLORS.pink} outlined>{deckSize}/15 kartu</Tag>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/deck')}>Ganti deck ⇄</Button>
            </div>

            <div className="flex min-h-[200px] items-center justify-center-safe overflow-x-auto px-2 pb-8 pt-4 sm:min-h-[250px] sm:pb-10 sm:pt-6">
              {preview.length === 0 ? (
                <p className="font-body text-da-muted">Deck masih kosong. Susun dulu di Deck Builder.</p>
              ) : (
                preview.map((card, i) => {
                  const offset = i - (preview.length - 1) / 2;
                  return (
                    <div
                      key={card.id ?? card.inventory_id}
                      className="-mx-4 shrink-0 transition-transform hover:z-10 hover:-translate-y-2 sm:-mx-3 lg:-mx-4 xl:-mx-3"
                      style={{ transform: `rotate(${offset * 4}deg) translateY(${Math.abs(offset) * 8}px)` }}
                    >
                      <GameCard card={card} size="xs" style={{ fontSize: 'clamp(6.5px, max(0.75vw, min(7.5px, 2.05vw)), 9.5px)' }} />
                    </div>
                  );
                })
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-[14px] border-2 border-da-line bg-da-inset p-1.5 md:grid-cols-4" role="radiogroup" aria-label="Mode pertandingan">
              {MODES.map((m) => {
                const active = mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={m.disabled}
                    onClick={() => { setMode(m.key); playSfx('select'); }}
                    className={[
                      'flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] px-2 py-2.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                      active ? 'bg-da-cyan text-da-ink' : 'text-da-text hover:bg-da-panel',
                    ].join(' ')}
                  >
                    <span className="font-display text-[15px] font-extrabold leading-tight">{m.title}</span>
                    <span className={`font-mono text-[11px] leading-tight ${active ? 'text-da-ink/70' : 'text-da-dim'}`}>{m.sub}</span>
                    {/* label di baris sendiri supaya label panjang bisa turun baris tanpa melebarkan kotak */}
                    {m.tag && (
                      <Tag color={m.disabled ? COLORS.line : '#a855f7'} textColor={m.disabled ? COLORS.muted : COLORS.ink} className="max-w-full text-[9px]">
                        <span className="whitespace-normal leading-tight">{m.tag}</span>
                      </Tag>
                    )}
                  </button>
                );
              })}
            </div>

            {error && <p role="alert" className="text-sm text-da-pink">{error}</p>}

            <button
              type="button"
              onClick={startBattle}
              disabled={busy}
              className="flex min-h-[72px] cursor-pointer items-center justify-center gap-5 rounded-[18px] border-3 border-da-ink bg-da-yellow px-6 sm:min-h-[84px] text-[#1a1300] shadow-[0_8px_0_0_#0a0c1a] transition-transform hover:brightness-105 active:translate-y-[5px] active:shadow-[0_3px_0_0_#0a0c1a] disabled:opacity-60"
            >
              <span className="font-display text-3xl font-extrabold sm:text-4xl">{busy ? 'MEMUAT...' : deckReady ? 'BATTLE!' : 'SUSUN DECK'}</span>
              <span className="hidden text-left font-mono text-xs font-bold sm:block">
                mode: {modeLabel}<br />deck: {profile?.active_deck?.name || 'Main Deck'}
              </span>
            </button>
          </Panel>

          {/* ===== Menu kanan ===== */}
          <nav className="flex flex-col gap-4" aria-label="Menu cepat">
            <MenuButton icon="rand()" title="Gacha" subtitle={pity ? `Pity ${pity.pity_counter}/${pity.pity_limit} · ${pity.pulls_until_pity} lagi` : 'Tarik kartu baru'} onClick={() => navigate('/gacha')} />
            <MenuButton icon="[15]" iconColor="#a855f7" title="Deck Builder" subtitle="Susun 15 kartu" onClick={() => navigate('/deck')} />
            <MenuButton icon="ls" iconColor="#3b82f6" title="Inventory" subtitle={profile ? `${profile.collection.cards_owned} kartu · upgrade` : 'Koleksi & upgrade'} onClick={() => navigate('/inventory')} />
            <MenuButton icon="log" iconColor={COLORS.green} title="Riwayat" subtitle={stats ? `${stats.matches_played} match · ${stats.wins} menang` : 'Hasil pertandingan'} onClick={() => navigate('/history')} />
          </nav>
        </div>
      </main>
    </ArenaBackground>
  );
}