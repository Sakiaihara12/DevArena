import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  red: '#FF2D6F',
  green: '#4ADE80',
};
const FONT_DISPLAY = "'Orbitron', sans-serif";
const FONT_MONO = "'JetBrains Mono', 'IBM Plex Mono', monospace";

const RARITY = { 5: '#FFC400', 4: '#A855F7', 3: '#3B82F6' };
const TYPE_COLOR = { DMG: '#FF4D7A', SHIELD: '#38BDF8', HEAL: '#4ADE80' };

// ===== Aturan battle =====
const MAX_HP = 100;
const CRIT_MULT = 1.2; // jawaban benar
const WRONG_MULT = 1; // jawaban salah / waktu habis = damage normal
const TRIVIA_TIME = 15; // detik
const BOT_CRIT_CHANCE = 0.3;
const BOT_DELAY = 1300;
const REWARD_WIN = 150;
const REWARD_LOSE = 30;

const TRIVIA_BANK = [
  {
    category: 'JavaScript',
    q: 'Apa output dari kode berikut?',
    code: 'console.log(typeof null);',
    options: ['"null"', '"object"', '"undefined"', '"number"'],
    answer: 1,
    explanation: 'typeof null adalah bug lama JavaScript.',
  },
  {
    category: 'React',
    q: 'Hook mana yang dipakai untuk menjalankan side-effect setelah komponen di-render?',
    options: ['useMemo', 'useEffect', 'useReducer', 'useRef'],
    answer: 1,
    explanation: 'useEffect berjalan setelah render selesai di-commit ke DOM.',
  },
  {
    category: 'Laravel',
    q: 'Perintah Artisan untuk membuat model sekaligus migration dan controller adalah?',
    code: 'php artisan ______',
    options: ['make:model Post -mc', 'create:model Post', 'db:seed Post', 'make:controller Post -m'],
    answer: 0,
    explanation: 'Flag -m membuat migration dan -c membuat controller.',
  },
  {
    category: 'HTTP',
    q: 'Status code yang menandakan request berhasil membuat resource baru adalah?',
    options: ['200 OK', '201 Created', '204 No Content', '302 Found'],
    answer: 1,
    explanation: '201 Created dipakai setelah POST yang berhasil membuat data.',
  },
  {
    category: 'JavaScript',
    q: 'Apa output dari kode berikut?',
    code: "console.log([1, 2, 3].map(n => n * 2).at(-1));",
    options: ['2', '3', '6', 'undefined'],
    answer: 2,
    explanation: 'map menghasilkan [2, 4, 6], dan .at(-1) mengambil elemen terakhir.',
  },
  {
    category: 'CSS',
    q: 'Properti mana yang membuat flex item tidak menyusut?',
    options: ['flex-grow: 0', 'flex-shrink: 0', 'flex-basis: 0', 'order: 0'],
    answer: 1,
    explanation: 'flex-shrink: 0 mencegah item mengecil saat ruang kurang.',
  },
];

const BOT_DECK = [
  { id: 'b1', name: 'Console Log', icon: '>_', rarity: 3, level: 2, value: 18, type: 'DMG' },
  { id: 'b2', name: 'Try-Catch Guard', icon: '{ }', rarity: 4, level: 1, value: 10, type: 'SHIELD' },
  { id: 'b3', name: 'Null Pointer', icon: '∅', rarity: 4, level: 1, value: 22, type: 'DMG' },
  { id: 'b4', name: 'Hotfix Patch', icon: '++', rarity: 3, level: 1, value: 12, type: 'HEAL' },
  { id: 'b5', name: 'Semicolon', icon: ';', rarity: 3, level: 1, value: 10, type: 'DMG' },
];

const getValue = (c) => c?.value ?? c?.power ?? c?.atk ?? c?.attack ?? 0;
const getType = (c) => (c?.type || 'DMG').toUpperCase();
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ===== Logika satu aksi (murni, tanpa side-effect) =====
function applyAction(g, actor, card, outcome) {
  // outcome: 'crit' | 'wrong' | 'normal'
  const mult = outcome === 'crit' ? CRIT_MULT : outcome === 'wrong' ? WRONG_MULT : 1;
  const amount = Math.max(1, Math.round(getValue(card) * mult));
  const type = getType(card);
  const self = actor === 'you' ? 'player' : 'enemy';
  const foe = actor === 'you' ? 'enemy' : 'player';
  const next = { ...g, hp: { ...g.hp }, shield: { ...g.shield } };
  const tag = outcome === 'crit' ? ' CRIT' : outcome === 'wrong' ? ' (salah)' : '';
  let effect = '';

  if (type === 'SHIELD') {
    next.shield[self] += amount;
    effect = `shield +${amount}`;
  } else if (type === 'HEAL') {
    next.hp[self] = Math.min(MAX_HP, next.hp[self] + amount);
    effect = `heal +${amount}`;
  } else {
    const absorbed = Math.min(next.shield[foe], amount);
    next.shield[foe] -= absorbed;
    next.hp[foe] = Math.max(0, next.hp[foe] - (amount - absorbed));
    effect = absorbed ? `−${amount - absorbed} (${absorbed} diblok)` : `−${amount}`;
    next.hit = { side: foe, n: (g.hit?.n || 0) + 1 };
  }

  next.log = [{ turn: g.turn, actor, text: `${card.name}${tag}`, effect }, ...g.log];
  next.turn = g.turn + 1;
  if (actor === 'bot') next.lastEnemyCard = card;
  if (actor === 'you') {
    next.moves = g.moves + 1;
    if (outcome === 'crit') next.crits = g.crits + 1;
  }
  return next;
}

// ===== Kartu =====
function CardFace({ card, compact = false }) {
  const color = RARITY[card.rarity] || RARITY[3];
  const type = getType(card);
  return (
    <div className="flex flex-col h-full p-2.5" style={{ background: '#0E1019' }}>
      <div className="flex items-center justify-between text-[10px]" style={{ fontFamily: FONT_MONO }}>
        <span style={{ color }}>{'★'.repeat(card.rarity || 3)}</span>
        <span style={{ color: C.muted }}>Lv.{card.level ?? 1}</span>
      </div>
      <div
        className={`mt-2 flex items-center justify-center font-bold ${compact ? 'h-[72px] text-xl' : 'h-[72px] text-2xl'}`}
        style={{ background: '#08090F', color, fontFamily: FONT_MONO }}
      >
        {card.icon || '</>'}
      </div>
      <p className="mt-2 text-[12px] font-semibold truncate" style={{ color: C.text }}>{card.name}</p>
      <div className="mt-1 flex items-center justify-between">
        <span className="text-[15px]" style={{ fontFamily: FONT_MONO, color: C.text }}>{getValue(card)}</span>
        <span
          className="text-[8px] px-1.5 py-[1px] tracking-wider"
          style={{ border: `1px solid ${TYPE_COLOR[type]}`, color: TYPE_COLOR[type], fontFamily: FONT_MONO }}
        >
          {type}
        </span>
      </div>
    </div>
  );
}

function HpBar({ value, color, shake }) {
  return (
    <div key={shake} className={`h-4 ${shake ? 'battle-shake' : ''}`} style={{ border: `1px solid ${C.border}`, background: '#08090F' }}>
      <div className="h-full transition-all duration-500" style={{ width: `${(value / MAX_HP) * 100}%`, background: color }} />
    </div>
  );
}

function ShieldBadge({ value }) {
  if (!value) return null;
  return (
    <span
      className="inline-block mt-2 text-[10px] px-2 py-0.5 tracking-wider"
      style={{ border: `1px solid ${TYPE_COLOR.SHIELD}`, color: TYPE_COLOR.SHIELD, fontFamily: FONT_MONO }}
    >
      SHIELD {value}
    </span>
  );
}

export default function BattlePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user = {}, activeDeck = [], recordMatch } = useGame();

  const mode = location.state?.mode === 'pvp' ? 'pvp' : 'bot';
  const roomCode = location.state?.roomCode;
  const enemyName = location.state?.opponent || (mode === 'pvp' ? 'Lawan' : 'AI Bot');
  const playerName = user.username || user.name || 'Player';

  const [game, setGame] = useState({
    hp: { player: MAX_HP, enemy: MAX_HP },
    shield: { player: 0, enemy: 0 },
    turn: 1,
    log: [],
    moves: 0,
    crits: 0,
    lastEnemyCard: null,
    hit: null,
  });
  const [phase, setPhase] = useState('player'); // player | trivia | bot | over
  const [selectedId, setSelectedId] = useState(activeDeck[0]?.id ?? null);
  const [trivia, setTrivia] = useState(null); // { question, picked, correct }
  const [result, setResult] = useState(null); // 'win' | 'lose'
  const [timeLeft, setTimeLeft] = useState(TRIVIA_TIME);

  const timerRef = useRef(null);
  const recordedRef = useRef(false);
  const questionOrder = useMemo(() => [...TRIVIA_BANK].sort(() => Math.random() - 0.5), []);
  const qIndex = useRef(0);

  const selected = activeDeck.find((c) => c.id === selectedId) || null;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // ===== Hitung mundur trivia; waktu habis = dianggap salah =====
  useEffect(() => {
    if (!trivia || trivia.picked !== null) return;
    if (timeLeft <= 0) {
      setTrivia((t) => ({ ...t, picked: -1, correct: false }));
      return;
    }
    const id = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [trivia, timeLeft]);

  // ===== Cek menang / kalah =====
  useEffect(() => {
    if (result) return;
    if (game.hp.enemy <= 0) finish('win');
    else if (game.hp.player <= 0) finish('lose');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.hp.enemy, game.hp.player]);

  const finish = (res) => {
    clearTimeout(timerRef.current);
    setResult(res);
    setPhase('over');
    if (recordedRef.current) return;
    recordedRef.current = true;
    const win = res === 'win';
    recordMatch?.({
      opponent: enemyName,
      mode: mode.toUpperCase(),
      result: win ? 'win' : 'lose',
      won: win,
      turns: game.turn,
      critRate: `${game.moves ? Math.round((game.crits / game.moves) * 100) : 0}%`,
      reward: win ? REWARD_WIN : REWARD_LOSE,
      date: 'Hari ini',
      createdAt: new Date().toISOString(),
    });
  };

  // ===== Alur giliran =====
  const openTrivia = () => {
    if (phase !== 'player' || !selected) return;
    const question = questionOrder[qIndex.current % questionOrder.length];
    qIndex.current += 1;
    setTrivia({ question, picked: null, correct: null });
    setTimeLeft(TRIVIA_TIME);
    setPhase('trivia');
  };

  const answer = (idx) => {
    if (trivia.picked !== null) return;
    setTrivia({ ...trivia, picked: idx, correct: idx === trivia.question.answer });
  };

  const confirmTurn = () => {
    const outcome = trivia.correct ? 'crit' : 'wrong';
    const next = applyAction(game, 'you', selected, outcome);
    setGame(next);
    setTrivia(null);

    if (next.hp.enemy <= 0) return; // efek menang akan menutup match

    setPhase('bot');
    timerRef.current = setTimeout(() => {
      const card = pick(BOT_DECK);
      const botOutcome = Math.random() < BOT_CRIT_CHANCE ? 'crit' : 'normal';
      setGame((g) => applyAction(g, 'bot', card, botOutcome));
      setPhase((p) => (p === 'over' ? p : 'player'));
    }, BOT_DELAY);
  };

  const surrender = () => {
    if (phase === 'over') return navigate('/dashboard');
    if (window.confirm('Yakin mau menyerah? Match akan dihitung kalah.')) finish('lose');
  };

  const selType = getType(selected);
  const selVal = getValue(selected);
  const selLabel = selType === 'DMG' ? 'ATK' : selType === 'SHIELD' ? 'SHIELD' : 'HEAL';
  const selWord = selType === 'DMG' ? 'Damage' : selType === 'SHIELD' ? 'Shield' : 'Heal';
  const critVal = Math.round(selVal * CRIT_MULT);

  return (
    <div className="min-h-screen flex flex-col text-white" style={{ background: C.bg }}>
      <style>{`
        @keyframes battle-shake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-6px) } 40% { transform: translateX(6px) } 60% { transform: translateX(-4px) } 80% { transform: translateX(3px) } }
        .battle-shake { animation: battle-shake .4s ease-in-out; }
        @keyframes battle-in { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
        .battle-in { animation: battle-in .35s ease-out; }
      `}</style>

      {/* ===== Top bar ===== */}
      <header className="h-[47px] px-8 grid grid-cols-3 items-center" style={{ borderBottom: `1px solid ${C.border}` }}>
        <span className="text-xs tracking-wider uppercase truncate" style={{ color: C.muted, fontFamily: FONT_MONO }}>
          Mode {mode}{roomCode ? ` · Room ${roomCode}` : ''} · {phase === 'over' ? 'Finished' : 'Ongoing'}
        </span>
        <span className="text-center text-sm tracking-[0.2em]" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
          TURN {String(game.turn).padStart(2, '0')}
        </span>
        <button
          onClick={surrender}
          className="justify-self-end text-xs font-bold tracking-widest uppercase cursor-pointer hover:underline"
          style={{ color: C.red, fontFamily: FONT_MONO }}
        >
          {phase === 'over' ? 'Keluar' : 'Menyerah'}
        </button>
      </header>

      {/* ===== Lawan ===== */}
      <section className="px-8 pt-6 flex items-start gap-6">
        <div
          className="w-[62px] h-[62px] shrink-0 flex items-center justify-center text-lg font-bold"
          style={{ border: `2px solid ${C.red}`, color: C.red, fontFamily: FONT_MONO }}
        >
          {mode === 'bot' ? 'AI' : enemyName.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-end justify-between">
            <h2 className="text-lg font-bold uppercase tracking-wider" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              {enemyName}
            </h2>
            <span className="text-sm" style={{ color: C.red, fontFamily: FONT_MONO }}>
              HP {game.hp.enemy}/{MAX_HP}
            </span>
          </div>
          <div className="mt-1">
            <HpBar value={game.hp.enemy} color={C.red} shake={game.hit?.side === 'enemy' ? game.hit.n : 0} />
          </div>
          <ShieldBadge value={game.shield.enemy} />
        </div>
        <div className="hidden md:flex gap-1.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-[43px] h-[61px]" style={{ border: `2px solid ${C.red}`, background: C.panel }} />
          ))}
        </div>
      </section>

      {/* ===== Tengah ===== */}
      <section className="flex-1 px-8 py-10 grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-10">
        <div className="justify-self-center lg:justify-self-end lg:mr-16">
          {game.lastEnemyCard && (
            <div key={game.turn} className="battle-in">
              <p className="text-[11px] tracking-[0.15em] mb-2" style={{ color: C.red, fontFamily: FONT_MONO }}>
                KARTU LAWAN TERAKHIR
              </p>
              <div
                className="w-[126px] p-[2px]"
                style={{ background: RARITY[game.lastEnemyCard.rarity], boxShadow: `0 0 14px ${RARITY[game.lastEnemyCard.rarity]}40` }}
              >
                <CardFace card={game.lastEnemyCard} compact />
              </div>
            </div>
          )}
        </div>

        <div className="text-center">
          {phase === 'bot' ? (
            <>
              <h3 className="text-4xl md:text-5xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.red }}>
                Enemy Turn
              </h3>
              <p className="mt-3" style={{ color: C.muted }}>{enemyName} sedang memilih kartu…</p>
            </>
          ) : (
            <>
              <h3 className="text-4xl md:text-5xl font-bold uppercase" style={{ fontFamily: FONT_DISPLAY, color: C.cyan }}>
                Your Turn
              </h3>
              <p className="mt-3" style={{ color: C.muted }}>Pilih 1 kartu, lalu jawab trivia untuk menyerang</p>
            </>
          )}
        </div>

        <div className="justify-self-center lg:justify-self-start lg:ml-16 w-full max-w-[300px]">
          <div className="p-4" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <p className="text-[11px] tracking-[0.15em] mb-3" style={{ color: C.muted, fontFamily: FONT_MONO }}>BATTLE LOG</p>
            {game.log.length === 0 && <p className="text-xs" style={{ color: C.dim }}>Belum ada aksi.</p>}
            <ul className="space-y-2 max-h-[150px] overflow-y-auto">
              {game.log.map((l) => (
                <li key={l.turn} className="text-xs leading-snug" style={{ fontFamily: FONT_MONO, color: C.text }}>
                  <span style={{ color: C.muted }}>T{l.turn}</span>{' '}
                  <span style={{ color: l.actor === 'you' ? C.cyan : C.red }}>{l.actor === 'you' ? 'YOU' : 'BOT'}</span>{' '}
                  {l.text} → {l.effect}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ===== Pemain ===== */}
      <section className="px-8 py-5 grid grid-cols-1 lg:grid-cols-[290px_1fr_auto] items-end gap-6" style={{ borderTop: `1px solid ${C.border}` }}>
        <div>
          <div className="flex items-end justify-between">
            <h2 className="text-lg font-bold uppercase tracking-wider" style={{ fontFamily: FONT_DISPLAY, color: C.text }}>
              {playerName}
            </h2>
            <span className="text-sm" style={{ color: C.cyan, fontFamily: FONT_MONO }}>
              HP {game.hp.player}/{MAX_HP}
            </span>
          </div>
          <div className="mt-1">
            <HpBar value={game.hp.player} color={C.cyan} shake={game.hit?.side === 'player' ? game.hit.n : 0} />
          </div>
          <ShieldBadge value={game.shield.player} />
          {selected && (
            <p className="mt-2 text-[11px] leading-snug" style={{ color: C.muted, fontFamily: FONT_MONO }}>
              Dipilih: {selected.name} · {selLabel} {selVal} → {critVal} jika benar
            </p>
          )}
        </div>

        <div className="flex justify-center gap-3 flex-wrap">
          {activeDeck.length === 0 && (
            <p className="text-sm" style={{ color: C.muted }}>
              Deck kosong.{' '}
              <button onClick={() => navigate('/deck')} className="underline cursor-pointer" style={{ color: C.cyan }}>Atur deck</button>
            </p>
          )}
          {activeDeck.map((card) => {
            const isSel = card.id === selectedId;
            const color = RARITY[card.rarity] || RARITY[3];
            return (
              <button
                key={card.id}
                onClick={() => phase === 'player' && setSelectedId(card.id)}
                disabled={phase !== 'player'}
                className="w-[136px] text-left p-[3px] transition-transform duration-200 enabled:cursor-pointer enabled:hover:-translate-y-1 disabled:opacity-60"
                style={{
                  transform: isSel ? 'translateY(-22px)' : undefined,
                  outline: isSel ? `2px solid ${C.cyan}` : '2px solid transparent',
                  outlineOffset: '2px',
                }}
              >
                <div className="p-[2px]" style={{ background: color, boxShadow: isSel ? `0 0 18px ${color}55` : 'none' }}>
                  <CardFace card={card} />
                </div>
              </button>
            );
          })}
        </div>

        <button
          onClick={openTrivia}
          disabled={phase !== 'player' || !selected}
          className="w-[138px] h-[51px] text-sm font-bold tracking-[0.2em] uppercase cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed justify-self-end"
          style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
        >
          Serang
        </button>
      </section>

      {/* ===== Modal trivia ===== */}
      {trivia && (() => {
        const answered = trivia.picked !== null;
        const timedOut = trivia.picked === -1;
        const q = trivia.question;
        const letter = (i) => String.fromCharCode(65 + i);
        const urgent = timeLeft <= 5 && !answered;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(5,6,9,0.9)' }}>
            <div
              className="battle-in w-full max-w-[790px]"
              style={{ background: C.panel, border: `1px solid ${C.cyan}`, boxShadow: `0 0 60px ${C.cyan}22` }}
            >
              {/* progress waktu */}
              <div className="h-2" style={{ background: '#08090F' }}>
                <div
                  className="h-full"
                  style={{
                    width: `${(Math.max(timeLeft, 0) / TRIVIA_TIME) * 100}%`,
                    background: urgent ? C.red : C.yellow,
                    transition: answered ? 'none' : 'width 1s linear',
                  }}
                />
              </div>

              <div className="p-6 md:p-8">
                {/* header */}
                <div className="flex items-center gap-3">
                  <span
                    className="px-2.5 py-1 text-xs font-bold uppercase"
                    style={{ background: C.yellow, color: '#05070E', fontFamily: FONT_MONO }}
                  >
                    {q.category}
                  </span>
                  <span className="text-sm truncate" style={{ color: C.muted, fontFamily: FONT_MONO }}>
                    {selected?.name} · {selLabel} {selVal}
                  </span>
                  <span className="ml-auto text-xl" style={{ color: urgent ? C.red : C.yellow, fontFamily: FONT_MONO }}>
                    00:{String(Math.max(timeLeft, 0)).padStart(2, '0')}
                  </span>
                </div>

                <h3 className="mt-5 text-2xl font-bold" style={{ color: C.text }}>{q.q}</h3>

                {q.code && (
                  <pre
                    className="mt-5 px-5 py-4 text-lg overflow-x-auto"
                    style={{ background: '#08090F', border: `1px solid ${C.border}`, color: '#C084FC', fontFamily: FONT_MONO }}
                  >
                    {q.code}
                  </pre>
                )}

                {/* opsi 2x2 */}
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {q.options.map((opt, idx) => {
                    const isAnswer = idx === q.answer;
                    const isPicked = idx === trivia.picked;
                    let border = C.border;
                    let color = C.text;
                    let bg = '#08090F';
                    let opacity = 1;
                    if (answered) {
                      if (isAnswer) { border = C.cyan; color = C.cyan; bg = '#0F2E38'; }
                      else if (isPicked) { border = C.red; color = '#FF4D7A'; bg = '#2A1226'; }
                      else opacity = 0.4;
                    }
                    return (
                      <button
                        key={idx}
                        onClick={() => answer(idx)}
                        disabled={answered}
                        className="flex items-center gap-4 px-4 py-3.5 text-left transition-colors enabled:cursor-pointer enabled:hover:border-[#00F0FF]"
                        style={{ background: bg, border: `1px solid ${border}`, opacity }}
                      >
                        <span
                          className="w-[34px] h-[34px] shrink-0 flex items-center justify-center text-sm font-bold"
                          style={{ border: `1px solid ${color}`, color, fontFamily: FONT_DISPLAY }}
                        >
                          {letter(idx)}
                        </span>
                        <span className="text-lg" style={{ color, fontFamily: FONT_MONO }}>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {/* bawah: hint / hasil */}
                {!answered ? (
                  <p className="mt-6 text-sm text-center leading-relaxed" style={{ color: C.muted }}>
                    Jawab benar untuk bonus {selWord.toLowerCase()} ×{CRIT_MULT} ({selVal} → {critVal}).{' '}
                    {selType === 'DMG'
                      ? 'Jawaban salah tetap menyerang dengan damage normal.'
                      : `Jawaban salah tetap memberi ${selWord.toLowerCase()} normal.`}
                  </p>
                ) : (
                  <div
                    className="battle-in mt-6 p-6 flex flex-col sm:flex-row sm:items-center gap-5"
                    style={{ border: `1px solid ${trivia.correct ? C.cyan : C.red}` }}
                  >
                    <div className="flex-1">
                      <p
                        className="text-3xl font-bold uppercase"
                        style={{ fontFamily: FONT_DISPLAY, color: trivia.correct ? C.yellow : '#FF4D7A' }}
                      >
                        {trivia.correct ? `Critical ×${CRIT_MULT}` : timedOut ? 'Waktu Habis' : 'Kurang Tepat'}
                      </p>
                      <p className="mt-1 leading-relaxed" style={{ color: C.text }}>
                        {trivia.correct ? (
                          <>Benar! {selWord} {selVal} → {critVal}</>
                        ) : (
                          <>
                            Jawaban benar: {letter(q.answer)}. {q.options[q.answer]}
                            {q.explanation ? ` — ${q.explanation}` : ''}
                            <br />
                            {selWord} normal {Math.round(selVal * WRONG_MULT)}.
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={confirmTurn}
                      className="px-9 py-4 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer transition-opacity hover:opacity-90"
                      style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
                    >
                      Lanjut
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===== Hasil match ===== */}
      {result && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center" style={{ background: 'rgba(8,9,14,0.96)' }}>
          <p className="battle-in text-xs tracking-[0.3em] uppercase" style={{ color: C.muted, fontFamily: FONT_MONO }}>
            // Match selesai · {game.turn - 1} turn
          </p>
          <h2
            className="battle-in mt-3 text-6xl md:text-7xl font-bold uppercase"
            style={{ fontFamily: FONT_DISPLAY, color: result === 'win' ? C.cyan : C.red }}
          >
            {result === 'win' ? 'Menang' : 'Kalah'}
          </h2>
          <p className="battle-in mt-4 text-lg" style={{ color: C.muted }}>
            vs {enemyName} · crit rate {game.moves ? Math.round((game.crits / game.moves) * 100) : 0}%
          </p>
          <p className="battle-in mt-2 text-2xl" style={{ color: C.yellow, fontFamily: FONT_MONO }}>
            +{result === 'win' ? REWARD_WIN : REWARD_LOSE} G
          </p>
          <div className="mt-10 flex gap-4">
            <button
              onClick={() => navigate('/lobby')}
              className="px-8 py-3.5 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer hover:opacity-90"
              style={{ background: C.cyan, color: '#05070E', fontFamily: FONT_DISPLAY }}
            >
              Main Lagi
            </button>
            <button
              onClick={() => navigate('/history')}
              className="px-8 py-3.5 text-sm font-bold tracking-[0.2em] uppercase cursor-pointer hover:bg-[#00F0FF]/10"
              style={{ border: `1px solid ${C.cyan}`, color: C.cyan, fontFamily: FONT_DISPLAY }}
            >
              Lihat Riwayat
            </button>
          </div>
        </div>
      )}
    </div>
  );
}