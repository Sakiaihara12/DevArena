import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Avatar, Button, Chip, Panel, Tag } from '../components/ui';
import NavbarV2 from '../components/ui/NavbarV2';
import { COLORS, avatarColor } from '../components/ui/theme';

// Lobby v2: pilih mode, buat/gabung room, dan ruang tunggu.

const CODE_LENGTH = 6;
const WAIT_POLL_MS = 3000;

const MODES = [
  { key: 'bot', icon: 'bot()', color: COLORS.green, title: 'Latihan vs AI Bot', tag: 'MVP', desc: 'Langsung mulai. Lawan bot, cocok untuk latihan trivia.' },
  { key: 'pvp', icon: '1v1', color: COLORS.cyan, title: 'PvP 1v1', tag: 'MVP', desc: 'Buat room lalu bagikan kode, atau gabung ke room teman.' },
  { key: 'ffa', icon: 'ffa', color: '#a855f7', title: 'Free-For-All', tag: 'BONUS', desc: '3–4 pemain saling serang. Pilih target tiap serangan.' },
  { key: 'team', icon: '2v2', color: COLORS.pink, title: 'Tim 2v2', tag: 'BONUS', desc: 'Dua tim, heal & shield bisa ke teman satu tim.' },
];

const STEPS = [
  ['01', COLORS.cyan, 'Ambil kartu sampai tangan berisi 3'],
  ['02', COLORS.yellow, 'Mainkan kartu selama RAM cukup'],
  ['03', COLORS.green, 'Jawab trivia, benar = efek ×1.2'],
  ['04', COLORS.pink, 'Akhiri giliran, RAM sisa hangus'],
];

/* ================= Ruang tunggu ================= */

function WaitingRoom({ room, myId, onCancel, onStart, busy }) {
  const [copied, setCopied] = useState(false);
  const players = room.players || [];
  const slots = Array.from({ length: room.max_players || 2 }, (_, i) => players[i] || null);
  const full = room.status !== 'waiting';
  const modeLabel = room.is_team_match ? 'Tim 2v2' : room.max_players > 2 ? `Free-For-All ${room.max_players} pemain` : 'PvP 1v1';
  const myTeam = players.find((p) => p.user_id === myId)?.team_group;

  const renderSlot = (p, i) => (p ? (
    <div className="flex min-w-[200px] flex-1 items-center gap-3 rounded-[16px] border-3 border-da-ink bg-da-panel-2 px-4 py-3 shadow-pop-sm">
      <Avatar name={p.name} src={p.avatar_url} color={p.user_id === myId ? COLORS.pink : avatarColor(i)} size={44} />
      <div className="min-w-0">
        <p className="truncate font-display text-base font-extrabold text-da-text">{p.name}{p.user_id === myId ? ' (kamu)' : ''}</p>
        <p className="font-mono text-[11px] text-da-green">✓ siap{p.user_id === room.host_user_id ? ' · host' : ''}</p>
      </div>
    </div>
  ) : (
    <div className="flex min-w-[200px] flex-1 items-center gap-3 rounded-[16px] border-2 border-dashed border-da-line px-4 py-3">
      <span className="flex size-11 items-center justify-center rounded-[12px] border-2 border-da-line font-display font-extrabold text-da-dim">?</span>
      <div>
        <p className="font-display text-base font-extrabold text-da-dim">Slot kosong</p>
        <p className="font-mono text-[11px] text-da-faint">menunggu...</p>
      </div>
    </div>
  ));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.room_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard ditolak browser */ }
  };

  return (
    <div className="da-pop-in fixed inset-0 z-40 flex overflow-y-auto bg-[#0a0c1a]/70 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="waiting-title" className="m-auto w-full max-w-[640px]">
        <Panel className="flex flex-col gap-5 rounded-[22px] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-da-cyan">// room {modeLabel}</p>
              <h2 id="waiting-title" className="font-display text-3xl font-extrabold text-da-text">{full ? 'Lawan bergabung!' : 'Menunggu lawan...'}</h2>
            </div>
            <span className="flex items-center gap-2 rounded-full border-2 border-da-line bg-da-inset px-3 py-1 font-mono text-[11px] text-da-muted">
              <span className="da-pulse-ring size-2 rounded-full bg-da-green" aria-hidden /> cek otomatis tiap 3 dtk
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border-2 border-da-line bg-da-inset px-5 py-4">
            <div>
              <p className="font-mono text-[11px] text-da-dim">kode room</p>
              <p className="font-mono text-4xl font-bold tracking-[0.15em] text-da-yellow">{room.room_code}</p>
            </div>
            <Button onClick={copy}>{copied ? 'Tersalin ✓' : 'Salin kode'}</Button>
          </div>

          {room.is_team_match ? (
            <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              {['A', 'B'].map((team, ti) => {
                const members = players.filter((p) => p.team_group === team);
                return (
                  <React.Fragment key={team}>
                    {ti > 0 && <span className="text-center font-display text-2xl font-extrabold text-da-yellow">vs</span>}
                    <div className="flex flex-col gap-2">
                      <p className="font-mono text-xs font-bold" style={{ color: team === myTeam ? COLORS.green : COLORS.pink }}>
                        Tim {team}{team === myTeam ? ' · timmu' : ''}
                      </p>
                      {[0, 1].map((k) => {
                        const p = members[k] || null;
                        return <React.Fragment key={p?.user_id ?? `${team}-${k}`}>{renderSlot(p, players.indexOf(p))}</React.Fragment>;
                      })}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {slots.map((p, i) => (
                <React.Fragment key={p?.user_id ?? `slot-${i}`}>
                  {i > 0 && <span className="font-display text-2xl font-extrabold text-da-yellow">vs</span>}
                  {renderSlot(p, i)}
                </React.Fragment>
              ))}
            </div>
          )}

          <div className="grid grid-cols-[auto_1fr] gap-3">
            <Button variant="ghost" size="lg" className="text-base" onClick={onCancel} disabled={busy || full}>Batalkan</Button>
            <Button variant="cta" size="lg" className="text-lg" onClick={onStart} disabled={!full}>Mulai battle</Button>
          </div>
          <p className="font-body text-sm text-da-muted">
            {full ? 'Room penuh, battle dimulai otomatis...' : 'Battle mulai otomatis begitu room penuh.'}
          </p>
        </Panel>
      </div>
    </div>
  );
}

/* ================= Halaman ================= */

export default function LobbyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, apiRequest, startBot, joinRoom, checkRoom, cancelRoom, activeDeck = [], decks = [] } = useGame();

  const initialMode = ['bot', 'pvp', 'ffa', 'team'].includes(location.state?.mode) ? location.state.mode : 'pvp';
  const [mode, setMode] = useState(initialMode);
  const [ffaSize, setFfaSize] = useState(4);
  const [code, setCode] = useState('');
  const [room, setRoom] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const codeInput = useRef(null);
  const [codeFocused, setCodeFocused] = useState(false);

  const activeDeckInfo = decks.find((d) => d.is_active);
  const deckReady = activeDeck.length === 15;
  const myId = user?.id;

  const goBattle = (roomCode, battleMode) => navigate('/battle', { state: { roomCode, mode: battleMode } });

  // Buka lagi room yang masih menunggu (dari Dashboard)
  useEffect(() => {
    const resume = location.state?.resumeRoom;
    if (!resume) return;
    checkRoom(resume).then((state) => {
      if (state?.status === 'waiting') setRoom(state);
      else if (state?.status === 'ongoing') goBattle(resume, state.mode);
    }).catch(() => {});
  }, [location.state?.resumeRoom]);

  // Ruang tunggu: cek tiap 3 detik, masuk battle begitu room penuh
  useEffect(() => {
    if (!room?.room_code || room.status !== 'waiting') return undefined;
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const latest = await checkRoom(room.room_code);
        if (!alive || !latest) return;
        setRoom(latest);
        if (latest.status === 'ongoing') setTimeout(() => goBattle(latest.room_code, latest.mode), 900);
      } catch { /* coba lagi di interval berikutnya */ }
    }, WAIT_POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [room?.room_code, room?.status]);

  const run = async (task) => {
    setBusy(true);
    setError('');
    try { await task(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const onBot = () => run(async () => {
    const res = await startBot();
    goBattle(res.room_code || res.code, 'bot');
  });

  const onCreate = () => run(async () => {
    const payload = await apiRequest('/matches', {
      method: 'POST',
      body: mode === 'team'
        ? { max_players: 4, is_team_match: true }
        : { max_players: mode === 'ffa' ? ffaSize : 2 },
    });
    setRoom(payload?.data ?? payload);
  });

  const onJoin = () => run(async () => {
    const roomCode = code.trim().toUpperCase();
    if (roomCode.length !== CODE_LENGTH) throw new Error(`Kode room harus ${CODE_LENGTH} karakter.`);
    const state = await joinRoom(roomCode);
    if (state?.status === 'ongoing') goBattle(roomCode, state.mode);
    else setRoom(state);
  });

  const onCancel = () => run(async () => {
    await cancelRoom(room.room_code);
    setRoom(null);
  });

  const selected = MODES.find((m) => m.key === mode);

  return (
    <ArenaBackground>
      <NavbarV2 />
      <main className="mx-auto flex max-w-[1440px] flex-col gap-7 px-4 py-8 lg:px-20 lg:py-10">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-sm text-da-cyan">// pilih mode pertandingan</p>
            <h1 className="font-display text-4xl font-extrabold leading-tight text-da-text sm:text-[40px]">Lobby</h1>
          </div>
          <div className="flex items-center gap-4 rounded-[14px] border-3 border-da-ink bg-da-panel py-2 pl-4 pr-2 shadow-pop-sm">
            <div>
              <p className="font-mono text-[10px] text-da-dim">deck dipakai</p>
              <p className="font-display text-base font-extrabold text-da-text">
                {activeDeckInfo?.name || 'Main Deck'} · {activeDeck.length}/15{' '}
                <span style={{ color: deckReady ? COLORS.green : COLORS.pink }}>{deckReady ? '✓' : '!'}</span>
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/deck')}>Ganti ⇄</Button>
          </div>
        </section>

        {!deckReady && (
          <p className="rounded-[12px] border-2 border-da-pink bg-[#3a1b2c] px-4 py-3 font-body text-sm text-da-text">
            Deck aktif harus berisi tepat 15 kartu sebelum bisa bertanding. <button type="button" onClick={() => navigate('/deck')} className="cursor-pointer font-bold text-da-cyan hover:underline">Susun deck →</button>
          </p>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[440px_minmax(0,1fr)]">
          {/* ===== Daftar mode ===== */}
          <div className="flex flex-col gap-4" role="radiogroup" aria-label="Mode">
            {MODES.map((m) => {
              const active = mode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={m.disabled}
                  onClick={() => { setMode(m.key); setError(''); }}
                  className={[
                    'flex cursor-pointer items-center gap-4 rounded-[18px] border-3 bg-da-panel p-4 text-left shadow-pop transition-transform disabled:cursor-not-allowed disabled:opacity-45',
                    active ? 'border-da-cyan bg-da-panel-2' : 'border-da-ink hover:-translate-y-0.5',
                  ].join(' ')}
                >
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-[12px] border-3 border-da-ink font-mono text-sm font-bold text-da-ink shadow-pop-sm" style={{ background: m.color }}>
                    {m.icon}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2 font-display text-xl font-extrabold text-da-text">
                      {m.title}
                      <Tag color={m.tag === 'MVP' ? COLORS.green : m.tag === 'BONUS' ? '#a855f7' : COLORS.line} textColor={m.disabled ? COLORS.muted : COLORS.ink} className="text-[9px]">{m.tag}</Tag>
                    </span>
                    <span className="font-body text-sm text-da-muted">{m.desc}</span>
                  </span>
                  {active && <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-da-ink bg-da-cyan font-bold text-da-ink" aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>

          {/* ===== Panel aksi ===== */}
          <Panel className="flex flex-col gap-6 rounded-[22px] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold text-da-text">{selected.title}</h2>
              <div className="flex flex-wrap gap-2">
                <Chip className="bg-da-inset">{mode === 'ffa' ? '3–4 pemain' : mode === 'team' ? '4 pemain · 2 tim' : mode === 'bot' ? '1 lawan bot' : '2 pemain'}</Chip>
                <Chip className="bg-da-inset">giliran bergantian</Chip>
                <Chip className="bg-da-inset">60 dtk / giliran</Chip>
              </div>
            </div>

            {mode === 'bot' ? (
              <div className="flex flex-col gap-4 rounded-[16px] border-2 border-da-line bg-da-inset p-5">
                <p className="font-body text-sm text-da-muted">Bot menjawab trivia dengan peluang 50%. Hadiah lebih kecil dari PvP, tapi bagus untuk mengasah hafalan materi.</p>
                <Button variant="cta" size="lg" className="text-lg sm:w-fit" onClick={onBot} disabled={busy || !deckReady}>
                  {busy ? 'Menyiapkan...' : 'Mulai latihan →'}
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-4 rounded-[16px] border-2 border-da-line bg-da-inset p-5">
                  <h3 className="font-display text-lg font-extrabold text-da-text">Buat room</h3>
                  <p className="font-body text-sm text-da-muted">
                    {mode === 'team'
                      ? 'Kamu jadi host di Tim A. Pemain yang gabung otomatis dibagi rata ke Tim A dan Tim B.'
                      : 'Kamu jadi host. Kode room muncul dan bisa dibagikan ke lawan.'}
                  </p>
                  {mode === 'ffa' && (
                    <div className="flex gap-2" role="radiogroup" aria-label="Jumlah pemain">
                      {[3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={ffaSize === n}
                          onClick={() => setFfaSize(n)}
                          className={`flex-1 cursor-pointer rounded-[10px] border-2 py-2 font-display font-bold ${ffaSize === n ? 'border-da-ink bg-da-cyan text-da-ink' : 'border-da-line text-da-text'}`}
                        >
                          {n} pemain
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex-1" />
                  <Button variant="cta" size="lg" className="text-base" onClick={onCreate} disabled={busy || !deckReady}>Buat room →</Button>
                </div>

                <div className="flex flex-col gap-4 rounded-[16px] border-2 border-da-line bg-da-inset p-5">
                  <h3 className="font-display text-lg font-extrabold text-da-text">Gabung room</h3>
                  <p className="font-body text-sm text-da-muted">Masukkan {CODE_LENGTH} karakter kode room dari temanmu.</p>
                  {/* Kotak kode: satu input tersembunyi di atas kotak-kotak huruf */}
                  <div className="relative flex gap-2" onClick={() => codeInput.current?.focus()}>
                    {Array.from({ length: CODE_LENGTH }, (_, i) => {
                      const char = code[i];
                      const isCursor = i === Math.min(code.length, CODE_LENGTH - 1) && codeFocused;
                      return (
                        <span
                          key={i}
                          className="flex h-12 flex-1 items-center justify-center rounded-[10px] border-2 font-mono text-lg font-bold text-da-text"
                          style={{ borderColor: isCursor ? COLORS.cyan : COLORS.line, background: COLORS.panel2 }}
                        >
                          {char || (isCursor ? '_' : '')}
                        </span>
                      );
                    })}
                    <input
                      ref={codeInput}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, CODE_LENGTH))}
                      onKeyDown={(e) => { if (e.key === 'Enter') onJoin(); }}
                      onFocus={() => setCodeFocused(true)}
                      onBlur={() => setCodeFocused(false)}
                      className="absolute inset-0 opacity-0"
                      aria-label="Kode room"
                      autoComplete="off"
                      inputMode="text"
                    />
                  </div>
                  <Button variant="ghost" size="lg" className="text-base" onClick={onJoin} disabled={busy || !deckReady || code.length !== CODE_LENGTH}>Gabung</Button>
                </div>
              </div>
            )}

            {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 font-body text-sm text-da-pink">{error}</p>}

            <div className="flex flex-col gap-3">
              <h3 className="font-display text-base font-extrabold text-da-text">Alur satu giliran</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {STEPS.map(([num, color, text]) => (
                  <div key={num} className="flex flex-col gap-1 rounded-[12px] border-3 border-da-ink bg-da-panel-2 p-3 shadow-pop-sm">
                    <span className="font-mono text-xs font-bold" style={{ color }}>{num}</span>
                    <span className="font-body text-sm font-bold leading-snug text-da-text">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </main>

      {room && (
        <WaitingRoom
          room={room}
          myId={myId}
          busy={busy}
          onCancel={onCancel}
          onStart={() => goBattle(room.room_code, room.mode)}
        />
      )}
    </ArenaBackground>
  );
}
