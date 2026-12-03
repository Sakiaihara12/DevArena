import React, { useEffect, useRef, useState } from 'react';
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
};
const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const DECK_SIZE = 15;
const POLL_MS = 2000;
const CODE_LEN = 6;

const getValue = (c) => c.value ?? c.power ?? c.atk ?? c.attack ?? 0;

// Fallback kalau context belum punya createRoom
const randomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: CODE_LEN }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

function ModeLabel({ children, color }) {
  return (
    <p className="text-xs tracking-[0.2em] uppercase" style={{ color, fontFamily: FONT_MONO }}>
      {children}
    </p>
  );
}

function Panel({ accent, children }) {
  return (
    <div
      className="lobby-panel relative p-8 flex flex-col h-full transition-shadow duration-300"
      style={{ '--accent': accent, background: C.panel, border: `1px solid ${C.border}`, borderTop: `3px solid ${accent}` }}
    >
      {children}
    </div>
  );
}

export default function LobbyPage() {
  const navigate = useNavigate();
  const { activeDeck = [], createRoom, startBot: createBotMatch, joinRoom, checkRoom, cancelRoom } = useGame();

  const [room, setRoom] = useState(null); // { code, status }
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const pollRef = useRef(null);

  const deckReady = activeDeck.length === DECK_SIZE;
  const totalAtk = activeDeck.reduce((s, c) => s + getValue(c), 0);

  // ===== Polling status room tiap 2 detik =====
  useEffect(() => {
    if (!room || room.status !== 'waiting' || !checkRoom) return;
    pollRef.current = setInterval(async () => {
      try {
        const res = await checkRoom(room.code);
        const status = typeof res === 'string' ? res : res?.status;
        if (status && status !== 'waiting') {
          clearInterval(pollRef.current);
          navigate('/battle', { state: { mode: 'pvp', roomCode: room.code } });
        }
      } catch {
        /* abaikan, coba lagi di interval berikutnya */
      }
    }, POLL_MS);
    return () => clearInterval(pollRef.current);
  }, [room, navigate]);

  const startBot = async () => {
    if (!deckReady || busy) return;
    setBusy(true); setError('');
    try {
      const res = await createBotMatch();
      const code = res?.room_code || res?.code;
      if (!code) throw new Error('Server tidak mengembalikan kode match.');
      navigate('/battle', { state: { mode: 'bot', roomCode: code } });
    } catch (err) { setError(err.message || 'Gagal memulai match bot.'); }
    finally { setBusy(false); }
  };

  const handleCreate = async () => {
    if (!deckReady || busy) return;
    setError('');
    setBusy(true);
    try {
      const res = createRoom ? await createRoom() : null;
      const code = (typeof res === 'string' ? res : res?.room_code || res?.code);
      if (!code) throw new Error('Server tidak mengembalikan kode room.');
      setRoom({ code, status: res?.status || 'waiting' });
    } catch (e) {
      setError(e?.message || 'Gagal membuat room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!deckReady || busy) return;
    if (code.length < 4) return setError('Masukkan kode room yang valid.');
    setError('');
    setBusy(true);
    try {
      if (joinRoom) await joinRoom(code);
      navigate('/battle', { state: { mode: 'pvp', roomCode: code } });
    } catch (err) {
      setError(err?.message || 'Room tidak ditemukan atau sudah penuh.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    clearInterval(pollRef.current);
    try {
      if (cancelRoom && room) await cancelRoom(room.code);
    } catch {
      /* tetap tutup di sisi UI */
    }
    setRoom(null);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard tidak tersedia */
    }
  };

  return (
    <div className="min-h-screen flex flex-col text-white" style={{ background: C.bg }}>
      <style>{`
        @keyframes lobby-dot { 0%, 80%, 100% { opacity: .2 } 40% { opacity: 1 } }
        .lobby-dot span { animation: lobby-dot 1.2s infinite; }
        .lobby-dot span:nth-child(2) { animation-delay: .2s; }
        .lobby-dot span:nth-child(3) { animation-delay: .4s; }
        .lobby-panel:hover { box-shadow: 0 0 32px color-mix(in srgb, var(--accent) 14%, transparent); }
        @keyframes lobby-scan { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
      `}</style>

      <Navbar />

      <main className="flex-1 w-full max-w-[1240px] mx-auto px-6 lg:px-8 py-8 flex flex-col justify-center">
        {/* ===== Header ===== */}
        <section className="mb-7">
          <p className="text-xs tracking-[0.2em] uppercase" style={{ color: C.cyan, fontFamily: FONT_MONO }}>
            // Pilih mode pertandingan
          </p>
          <h1 className="mt-1 text-4xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
            Lobby
          </h1>
        </section>

        {!deckReady && (
          <div
            className="mb-6 px-5 py-3 flex items-center justify-between gap-4 text-sm"
            style={{ border: `1px solid ${C.yellow}`, background: `${C.yellow}0D`, color: C.yellow }}
          >
            <span>Deck kamu baru {activeDeck.length}/{DECK_SIZE} kartu. Lengkapi dulu sebelum bertanding.</span>
            <button onClick={() => navigate('/deck')} className="underline cursor-pointer whitespace-nowrap">
              Atur deck
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch lg:min-h-[480px]">
          {/* ===== Mode 01: Bot ===== */}
          <Panel accent={C.cyan}>
            <ModeLabel color={C.cyan}>Mode 01 / Bot</ModeLabel>
            <h2 className="mt-3 text-3xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              Latihan vs AI Bot
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed" style={{ color: C.muted }}>
              Langsung bertanding tanpa menunggu lawan. Cocok untuk mencoba deck baru dan mengulang materi trivia.
            </p>

            <ul className="mt-6 space-y-2 text-sm" style={{ fontFamily: FONT_MONO, color: C.text }}>
              {['Giliran bergantian, 1 kartu per giliran', 'Jawaban benar = damage ×1.2', 'Hasil tetap masuk riwayat'].map(
                (t) => (
                  <li key={t}>
                    <span style={{ color: C.cyan }}>&gt;</span> {t}
                  </li>
                )
              )}
            </ul>

            <div className="mt-auto pt-8">
              <button
                onClick={startBot}
                disabled={!deckReady || busy}
                className="w-full py-4 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer transition-all hover:opacity-90 enabled:active:scale-[0.98] disabled:opacity-35 disabled:cursor-not-allowed"
                style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
              >
                {busy ? 'MENGHUBUNGKAN...' : 'Mulai Latihan'}
              </button>
              <p className="mt-3 text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                Deck dipakai: Main Deck · {activeDeck.length} kartu · ATK <span style={{ color: C.yellow }}>{totalAtk}</span>
              </p>
            </div>
          </Panel>

          {/* ===== Mode 02: PvP ===== */}
          <Panel accent={C.yellow}>
            <ModeLabel color={C.yellow}>Mode 02 / PvP</ModeLabel>
            <h2 className="mt-3 text-3xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              PvP 1 vs 1
            </h2>

            {!room ? (
              <>
                <p className="mt-3 text-[15px] leading-relaxed" style={{ color: C.muted }}>
                  Buat room dan bagikan kodenya ke teman, atau masuk ke room yang sudah ada.
                </p>

                <button
                  onClick={handleCreate}
                  disabled={!deckReady || busy}
                  className="mt-6 w-full py-4 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{ background: C.yellow, color: '#05070E', fontFamily: FONT_DISPLAY }}
                >
                  {busy ? 'Membuat room…' : 'Buat Room'}
                </button>

                <div className="my-5 flex items-center gap-4">
                  <span className="flex-1" style={{ borderTop: `1px solid ${C.border}` }} />
                  <span className="text-[11px] tracking-[0.2em]" style={{ color: C.dim, fontFamily: FONT_MONO }}>ATAU</span>
                  <span className="flex-1" style={{ borderTop: `1px solid ${C.border}` }} />
                </div>

                <form onSubmit={handleJoin}>
                  <label className="text-[11px] tracking-[0.15em]" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                    KODE ROOM
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN))}
                      placeholder="ARN7K2"
                      className="flex-1 min-w-0 px-4 py-3.5 text-lg tracking-[0.3em] outline-none focus:border-[#FFF000]"
                      style={{ background: '#08090F', border: `1px solid ${C.border}`, color: C.text, fontFamily: FONT_MONO }}
                    />
                    <button
                      type="submit"
                      disabled={!deckReady || busy || joinCode.length < 4}
                      className="px-6 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer transition-colors hover:bg-[#FFF000]/10 disabled:opacity-35 disabled:cursor-not-allowed"
                      style={{ border: `1px solid ${C.yellow}`, color: C.yellow, fontFamily: FONT_DISPLAY }}
                    >
                      Gabung
                    </button>
                  </div>
                </form>

                {error && <p className="mt-3 text-sm" style={{ color: C.red }}>{error}</p>}

                <div className="mt-auto pt-6 flex items-center justify-between">
                  <span className="text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>Kode {CODE_LEN} karakter</span>
                  <button onClick={() => navigate('/deck')} className="text-sm cursor-pointer hover:underline" style={{ color: C.cyan }}>
                    Ganti deck
                  </button>
                </div>
              </>
            ) : (
              /* ===== State: menunggu lawan ===== */
              <div className="mt-6 flex flex-col flex-1">
                <p className="text-[11px] tracking-[0.2em]" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                  KODE ROOM KAMU
                </p>
                <div className="mt-2 flex gap-2">
                  <div
                    className="flex-1 px-4 py-4 text-3xl font-bold tracking-[0.35em] text-center"
                    style={{ background: '#08090F', border: `1px solid ${C.yellow}`, color: C.yellow, fontFamily: FONT_MONO }}
                  >
                    {room.code}
                  </div>
                  <button
                    onClick={handleCopy}
                    className="w-[110px] text-sm font-bold tracking-[0.15em] uppercase cursor-pointer transition-colors hover:bg-[#FFF000]/10"
                    style={{ border: `1px solid ${C.yellow}`, color: C.yellow, fontFamily: FONT_DISPLAY }}
                  >
                    {copied ? 'Tersalin' : 'Salin'}
                  </button>
                </div>

                <div className="mt-8 relative h-[2px] overflow-hidden" style={{ background: C.border }}>
                  <div className="absolute inset-y-0 w-1/3" style={{ background: C.yellow, animation: 'lobby-scan 1.4s linear infinite' }} />
                </div>

                <p className="mt-6 text-lg" style={{ color: C.text }}>
                  Menunggu lawan bergabung
                  <span className="lobby-dot"><span>.</span><span>.</span><span>.</span></span>
                </p>
                <p className="mt-1 text-xs" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                  status: {room.status} · cek tiap {POLL_MS / 1000} detik
                </p>

                <div className="mt-auto pt-8">
                  <button
                    onClick={handleCancel}
                    className="w-full py-4 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer transition-colors hover:bg-[#FF4D7A]/10"
                    style={{ border: `1px solid ${C.red}`, color: C.red, fontFamily: FONT_DISPLAY }}
                  >
                    Batalkan
                  </button>
                </div>
              </div>
            )}
          </Panel>
        </div>
      </main>
    </div>
  );
}