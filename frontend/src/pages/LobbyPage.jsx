
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useGame } from '../context/GameContext';

const C = {
  panel: '#1b1e3b',
  card: '#242748',
  inner: '#0f1126',
  ink: '#0a0b18',
  line: '#323663',
  text: '#eef0ff',
  muted: '#a3a8d0',
  cyan: '#22d3ee',
  green: '#4ade80',
  purple: '#a855f7',
  pink: '#ff4f93',
  yellow: '#ffd23f',
  red: '#ff4d7a',
};

const HEAD = "'Baloo 2', sans-serif";
const BODY = "'Nunito', sans-serif";
const MONO = "'JetBrains Mono', monospace";

const DECK_SIZE = 15;
const POLL_MS = 2000;
const CODE_LENGTH = 6;

const getValue = (c) =>
  c.value ?? c.power ?? c.atk ?? c.attack ?? 0;

const MODES = [
  {
    id: 'bot',
    icon: 'bot()',
    color: C.green,
    title: 'Latihan vs AI Bot',
    badge: 'MVP',
    badgeColor: C.green,
    desc: 'Langsung mulai. Lawan bot untuk berlatih strategi dan trivia.',
    tags: ['1 pemain', 'lawan AI'],
  },
  {
    id: 'pvp',
    icon: '1v1',
    color: C.cyan,
    title: 'PvP 1v1',
    badge: 'MVP',
    badgeColor: C.green,
    desc: 'Buat room lalu bagikan kode, atau gabung ke room teman.',
    tags: ['2 pemain', 'giliran bergantian'],
  },
  {
    id: 'ffa',
    icon: 'FFA',
    color: C.purple,
    title: 'Free-For-All',
    badge: 'SEGERA',
    badgeColor: C.line,
    desc: '3–4 pemain saling berhadapan.',
    tags: ['3–4 pemain'],
    disabled: true,
  },
  {
    id: 'team',
    icon: '2v2',
    color: C.pink,
    title: 'Tim 2v2',
    badge: 'SEGERA',
    badgeColor: C.line,
    desc: 'Dua tim bekerja sama dalam pertandingan.',
    tags: ['2 lawan 2'],
    disabled: true,
  },
];

const STEPS = [
  ['01', C.cyan, 'Ambil kartu sampai tangan berisi 3'],
  ['02', C.yellow, 'Mainkan kartu selama RAM cukup'],
  ['03', C.green, 'Jawab trivia untuk mengaktifkan efek'],
  ['04', C.pink, 'Akhiri giliran untuk melanjutkan permainan'],
];

const box = (extra = {}) => ({
  border: `2px solid ${C.ink}`,
  boxShadow: `0 4px 0 ${C.ink}`,
  ...extra,
});

const buttonStyle = (bg, color) =>
  box({
    width: '100%',
    padding: '16px',
    borderRadius: 12,
    background: bg,
    color,
    fontFamily: HEAD,
    fontSize: 18,
    fontWeight: 800,
    cursor: 'pointer',
  });

export default function LobbyPage() {
  const navigate = useNavigate();

  const {
    activeDeck = [],
    createRoom,
    startBot,
    joinRoom,
    checkRoom,
    cancelRoom,
  } = useGame();

  const [mode, setMode] = useState('pvp');
  const [room, setRoom] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const pollRef = useRef(null);

  const deckReady = activeDeck.length === DECK_SIZE;
  const totalAtk = activeDeck.reduce(
    (sum, card) => sum + getValue(card),
    0
  );

  const active = MODES.find((item) => item.id === mode);

  const blocked = !deckReady || busy;
  const joinBlocked =
    blocked || joinCode.length !== CODE_LENGTH;

  // Polling status room setiap 2 detik
  useEffect(() => {
    if (!room || room.status !== 'waiting' || !checkRoom) {
      return;
    }

    pollRef.current = setInterval(async () => {
      try {
        const res = await checkRoom(room.code);
        const status =
          typeof res === 'string' ? res : res?.status;

        if (status && status !== 'waiting') {
          clearInterval(pollRef.current);
          navigate('/battle', {
            state: {
              mode: 'pvp',
              roomCode: room.code,
            },
          });
        }
      } catch {
        // Coba kembali pada interval berikutnya.
      }
    }, POLL_MS);

    return () => clearInterval(pollRef.current);
  }, [room, navigate, checkRoom]);

  // Memulai pertandingan melawan Bot
  const handleStartBot = async () => {
    if (!deckReady || busy) return;

    setBusy(true);
    setError('');

    try {
      const res = await startBot();
      const code = res?.room_code || res?.code;

      if (!code) {
        throw new Error(
          'Server tidak mengembalikan kode match.'
        );
      }

      navigate('/battle', {
        state: {
          mode: 'bot',
          roomCode: code,
        },
      });
    } catch (err) {
      setError(
        err.message || 'Gagal memulai match bot.'
      );
    } finally {
      setBusy(false);
    }
  };

  // Membuat room PvP
  const handleCreate = async () => {
    if (!deckReady || busy) return;

    setError('');
    setBusy(true);

    try {
      const res = createRoom ? await createRoom() : null;

      const code =
        typeof res === 'string'
          ? res
          : res?.room_code || res?.code;

      if (!code) {
        throw new Error(
          'Server tidak mengembalikan kode room.'
        );
      }

      setRoom({
        code,
        status: res?.status || 'waiting',
      });
    } catch (err) {
      setError(
        err.message || 'Gagal membuat room.'
      );
    } finally {
      setBusy(false);
    }
  };

  // Bergabung ke room teman
  const handleJoin = async (event) => {
    event.preventDefault();

    const code = joinCode.trim().toUpperCase();

    if (!deckReady || busy) return;

    if (code.length !== CODE_LENGTH) {
      return setError(
        `Masukkan kode room ${CODE_LENGTH} karakter.`
      );
    }

    setError('');
    setBusy(true);

    try {
      if (joinRoom) {
        await joinRoom(code);
      }

      navigate('/battle', {
        state: {
          mode: 'pvp',
          roomCode: code,
        },
      });
    } catch (err) {
      setError(
        err.message ||
        'Room tidak ditemukan atau sudah penuh.'
      );
    } finally {
      setBusy(false);
    }
  };

  // Membatalkan room
  const handleCancel = async () => {
    clearInterval(pollRef.current);

    try {
      if (cancelRoom && room) {
        await cancelRoom(room.code);
      }
    } catch {
      // Tetap tutup tampilan room di UI.
    }

    setRoom(null);
    setCopied(false);
  };

  // Menyalin kode room
  const handleCopy = async () => {
    if (!room) return;

    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      setError('Tidak bisa menyalin kode room.');
    }
  };

  const roomCard = {
    background: C.inner,
    border: `2px solid ${C.line}`,
    borderRadius: 16,
    padding: 22,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  };

  const headingStyle = {
    margin: 0,
    fontFamily: HEAD,
    fontSize: 22,
  };

  const paragraphStyle = {
    margin: 0,
    color: C.muted,
    fontSize: 14,
    lineHeight: 1.5,
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: C.ink,
        color: C.text,
        fontFamily: BODY,
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=JetBrains+Mono:wght@500;700&family=Nunito:wght@400;600;800&display=swap');

        .lobby {
          max-width: 1280px;
          margin: 0 auto;
          padding: 32px 24px;
          width: 100%;
        }

        .lobby * {
          box-sizing: border-box;
        }

        .lobby-grid {
          display: grid;
          grid-template-columns: 440px 1fr;
          gap: 24px;
          align-items: start;
        }

        .lobby-rooms {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
        }

        .lobby-steps {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 12px;
        }

        .lobby button:focus-visible {
          outline: 3px solid ${C.text};
          outline-offset: 2px;
        }

        .lobby button:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .lobby-mode:hover:not(:disabled) {
          transform: translateY(-2px);
        }

        .lobby-dot span {
          animation: lobby-dot 1.2s infinite;
        }

        .lobby-dot span:nth-child(2) {
          animation-delay: .2s;
        }

        .lobby-dot span:nth-child(3) {
          animation-delay: .4s;
        }

        @keyframes lobby-dot {
          0%, 80%, 100% { opacity: .2 }
          40% { opacity: 1 }
        }

        @keyframes lobby-scan {
          from { transform: translateX(-100%); }
          to { transform: translateX(300%); }
        }

        .lobby-scan {
          animation: lobby-scan 1.4s linear infinite;
        }

        @media (max-width: 1100px) {
          .lobby-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 700px) {
          .lobby {
            padding: 24px 16px;
          }

          .lobby-rooms {
            grid-template-columns: 1fr;
          }

          .lobby-steps {
            grid-template-columns: 1fr 1fr;
          }

          .lobby-panel {
            padding: 20px !important;
          }
        }
      `}</style>

      <Navbar />

      <main className="lobby flex-1">
        {/* Header */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: MONO,
                fontSize: 13,
                color: C.cyan,
              }}
            >
              // pilih mode pertandingan
            </div>

            <h1
              style={{
                margin: 0,
                fontFamily: HEAD,
                fontSize: 40,
                lineHeight: 1.1,
              }}
            >
              Lobby
            </h1>
          </div>

          <div
            style={box({
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              background: C.panel,
              borderRadius: 14,
              padding: '10px 12px 10px 18px',
            })}
          >
            <div>
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 11,
                  color: C.muted,
                }}
              >
                deck dipakai
              </div>

              <div
                style={{
                  fontFamily: HEAD,
                  fontWeight: 700,
                  fontSize: 16,
                }}
              >
                Main Deck · {activeDeck.length}/{DECK_SIZE}{' '}
                <span
                  style={{
                    color: deckReady ? C.green : C.pink,
                  }}
                >
                  {deckReady ? '✓' : '!'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/deck')}
              style={box({
                background: C.card,
                color: C.text,
                borderRadius: 8,
                padding: '8px 12px',
                fontFamily: HEAD,
                fontWeight: 700,
                cursor: 'pointer',
              })}
            >
              Ganti ⇄
            </button>
          </div>
        </header>

        {!deckReady && (
          <div
            role="alert"
            style={{
              marginBottom: 20,
              padding: 16,
              background: `${C.pink}12`,
              border: `1px solid ${C.pink}`,
              borderRadius: 10,
              color: C.pink,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <span>
              Deck kamu baru {activeDeck.length}/{DECK_SIZE} kartu.
              Lengkapi dulu sebelum bertanding.
            </span>

            <button
              onClick={() => navigate('/deck')}
              style={{
                color: C.cyan,
                textDecoration: 'underline',
                cursor: 'pointer',
              }}
            >
              Atur deck
            </button>
          </div>
        )}

        <div className="lobby-grid">
          {/* Pilihan mode */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            {MODES.map((item) => {
              const selected = item.id === mode;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  aria-pressed={selected}
                  onClick={() => {
                    setMode(item.id);
                    setError('');
                  }}
                  className="lobby-mode"
                  style={box({
                    display: 'flex',
                    alignItems: 'center',
                    gap: 18,
                    textAlign: 'left',
                    padding: 18,
                    borderRadius: 16,
                    color: C.text,
                    fontFamily: BODY,
                    background: selected ? C.card : C.panel,
                    border: `3px solid ${
                      selected ? C.cyan : C.ink
                    }`,
                    cursor: item.disabled ? 'not-allowed' : 'pointer',
                    transition: 'transform .2s',
                    opacity: item.disabled ? 0.55 : 1,
                  })}
                >
                  <span
                    style={box({
                      width: 56,
                      height: 56,
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 12,
                      background: item.color,
                      color: C.ink,
                      fontFamily: MONO,
                      fontWeight: 700,
                      fontSize: 16,
                    })}
                  >
                    {item.icon}
                  </span>

                  <span style={{ flex: 1 }}>
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                        fontFamily: HEAD,
                        fontWeight: 800,
                        fontSize: 20,
                      }}
                    >
                      {item.title}

                      <span
                        style={{
                          fontFamily: MONO,
                          fontSize: 10,
                          padding: '1px 6px',
                          borderRadius: 5,
                          background: item.badgeColor,
                          color: item.disabled ? C.muted : C.ink,
                        }}
                      >
                        {item.badge}
                      </span>
                    </span>

                    <span
                      style={{
                        display: 'block',
                        ...paragraphStyle,
                      }}
                    >
                      {item.desc}
                    </span>
                  </span>

                  {selected && (
                    <span
                      aria-hidden="true"
                      style={{
                        width: 24,
                        height: 24,
                        flexShrink: 0,
                        borderRadius: '50%',
                        background: C.cyan,
                        color: C.ink,
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 800,
                      }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Panel kanan */}
          <section
            className="lobby-panel"
            style={box({
              background: C.panel,
              borderRadius: 20,
              padding: 28,
              minWidth: 0,
            })}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 20,
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontFamily: HEAD,
                  fontSize: 26,
                }}
              >
                {active.title}
              </h2>

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                {active.tags.map((tag) => (
                  <span
                    key={tag}
                    style={{
                      fontFamily: MONO,
                      fontSize: 12,
                      color: C.muted,
                      border: `2px solid ${C.line}`,
                      borderRadius: 99,
                      padding: '3px 10px',
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Mode Bot */}
            {mode === 'bot' && (
              <div style={roomCard}>
                <h3 style={headingStyle}>Lawan AI Bot</h3>

                <p style={paragraphStyle}>
                  Langsung mulai tanpa kode room.
                  Hadapi AI Bot dan latih strategi permainanmu.
                </p>

                <button
                  type="button"
                  disabled={blocked}
                  onClick={handleStartBot}
                  style={buttonStyle(C.yellow, C.ink)}
                >
                  {busy ? 'MENGHUBUNGKAN...' : 'Mulai Latihan ➜'}
                </button>

                <div
                  style={{
                    color: C.muted,
                    fontFamily: MONO,
                    fontSize: 12,
                  }}
                >
                  Deck dipakai: Main Deck · {activeDeck.length} kartu
                  <br />
                  Total ATK:{' '}
                  <span style={{ color: C.yellow }}>
                    {totalAtk}
                  </span>
                </div>
              </div>
            )}

            {/* Mode PvP */}
            {mode === 'pvp' && (
              <>
                {!room ? (
                  <div className="lobby-rooms">
                    <div style={roomCard}>
                      <h3 style={headingStyle}>Buat room</h3>

                      <p style={paragraphStyle}>
                        Kamu menjadi host. Buat kode room dan bagikan
                        kepada temanmu.
                      </p>

                      <button
                        type="button"
                        disabled={blocked}
                        onClick={handleCreate}
                        style={buttonStyle(C.yellow, C.ink)}
                      >
                        {busy ? 'MEMBUAT ROOM...' : 'Buat Room ➜'}
                      </button>
                    </div>

                    <form onSubmit={handleJoin} style={roomCard}>
                      <h3 style={headingStyle}>Gabung room</h3>

                      <p style={paragraphStyle}>
                        Masukkan kode room dari temanmu.
                      </p>

                      <input
                        value={joinCode}
                        maxLength={CODE_LENGTH}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="ARN7K2"
                        onChange={(event) =>
                          setJoinCode(
                            event.target.value
                              .toUpperCase()
                              .replace(/[^A-Z0-9]/g, '')
                              .slice(0, CODE_LENGTH)
                          )
                        }
                        style={{
                          width: '100%',
                          padding: 14,
                          background: C.card,
                          border: `2px solid ${C.line}`,
                          borderRadius: 10,
                          color: C.text,
                          fontFamily: MONO,
                          fontSize: 20,
                          letterSpacing: '0.2em',
                          outline: 'none',
                        }}
                      />

                      <button
                        type="submit"
                        disabled={joinBlocked}
                        style={buttonStyle(C.card, C.text)}
                      >
                        {busy ? 'MENGGABUNGKAN...' : 'Gabung'}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div
                    style={{
                      ...roomCard,
                      padding: 24,
                    }}
                  >
                    <h3 style={headingStyle}>Menunggu lawan</h3>

                    <p style={paragraphStyle}>
                      Bagikan kode berikut kepada temanmu.
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          padding: 16,
                          textAlign: 'center',
                          background: C.card,
                          border: `2px solid ${C.yellow}`,
                          borderRadius: 10,
                          color: C.yellow,
                          fontFamily: MONO,
                          fontSize: 28,
                          fontWeight: 700,
                          letterSpacing: '0.25em',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {room.code}
                      </div>

                      <button
                        type="button"
                        onClick={handleCopy}
                        style={buttonStyle(C.card, C.text)}
                      >
                        {copied ? 'Tersalin ✓' : 'Salin kode'}
                      </button>
                    </div>

                    <div
                      style={{
                        height: 3,
                        overflow: 'hidden',
                        background: C.line,
                      }}
                    >
                      <div
                        className="lobby-scan"
                        style={{
                          height: '100%',
                          width: '33%',
                          background: C.yellow,
                        }}
                      />
                    </div>

                    <p style={{ margin: 0, fontSize: 16 }}>
                      Menunggu lawan bergabung
                      <span className="lobby-dot">
                        <span>.</span>
                        <span>.</span>
                        <span>.</span>
                      </span>
                    </p>

                    <p
                      style={{
                        ...paragraphStyle,
                        fontFamily: MONO,
                        fontSize: 12,
                      }}
                    >
                      Status: {room.status} · cek setiap 2 detik
                    </p>

                    <button
                      type="button"
                      onClick={handleCancel}
                      style={buttonStyle(C.red, C.text)}
                    >
                      Batalkan Room
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Pesan error */}
            {error && (
              <p
                role="alert"
                style={{
                  color: C.red,
                  background: `${C.red}12`,
                  border: `1px solid ${C.red}`,
                  borderRadius: 8,
                  padding: 12,
                  marginTop: 16,
                  fontSize: 13,
                }}
              >
                {error}
              </p>
            )}

            {/* Informasi deck */}
            <div
              style={{
                marginTop: 20,
                fontFamily: MONO,
                fontSize: 12,
                color: C.muted,
              }}
            >
              Deck: {activeDeck.length}/{DECK_SIZE} kartu · Total ATK:{' '}
              <span style={{ color: C.yellow }}>{totalAtk}</span>
            </div>

            {/* Alur permainan */}
            <h3
              style={{
                fontFamily: HEAD,
                fontSize: 17,
                margin: '28px 0 12px',
              }}
            >
              Alur satu giliran
            </h3>

            <div className="lobby-steps">
              {STEPS.map(([number, color, description]) => (
                <div
                  key={number}
                  style={box({
                    background: C.card,
                    borderRadius: 12,
                    padding: '12px 14px',
                  })}
                >
                  <div
                    style={{
                      fontFamily: MONO,
                      fontWeight: 700,
                      fontSize: 13,
                      color,
                    }}
                  >
                    {number}
                  </div>

                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 14,
                      lineHeight: 1.35,
                    }}
                  >
                    {description}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
