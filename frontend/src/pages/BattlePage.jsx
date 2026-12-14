import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import {
  ArenaBackground,
  Avatar,
  Button,
  CardBack,
  CardPile,
  CategoryBadge,
  Chip,
  EffectBadge,
  GameCard,
  HpBar,
  Panel,
  RamPips,
  Tag,
} from '../components/ui';
import { COLORS, avatarColor, effectInfo, initials } from '../components/ui/theme';
import { SoundToggle, playSfx } from '../components/BackgroundMusic';

// ===== Angka game (sama dengan backend/config/game.php) =====
const HP_MAX = 100;
const RAM_MAX = 5;
const TURN_SECONDS = 60;
const CRIT_MULTIPLIER = 1.2;
const POLL_MS = 2000;
const BOT_POLL_MS = 600; // saat giliran bot, supaya tiap aksinya cepat tampil
const ROOM_KEY = 'devarena_room';

// ===== Animasi khusus arena =====
const BATTLE_CSS = `
@keyframes ba-float { 0% { transform: translate(-50%, 0) scale(.7); opacity: 0; } 15% { transform: translate(-50%, -8px) scale(1.15); opacity: 1; } 100% { transform: translate(-50%, -64px) scale(1); opacity: 0; } }
@keyframes ba-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-8px) rotate(-1deg); } 40% { transform: translateX(7px) rotate(1deg); } 60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }
@keyframes ba-banner { 0% { transform: translate(-50%, -50%) scale(.6) rotate(-4deg); opacity: 0; } 18% { transform: translate(-50%, -50%) scale(1.08) rotate(-2deg); opacity: 1; } 80% { transform: translate(-50%, -50%) scale(1) rotate(-2deg); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(.9) rotate(-2deg); opacity: 0; } }
@keyframes ba-card-in { 0% { transform: translateY(160px) scale(.6) rotate(-8deg); opacity: 0; } 70% { transform: translateY(-6px) scale(1.04) rotate(1deg); opacity: 1; } 100% { transform: translateY(0) scale(1) rotate(0); opacity: 1; } }
@keyframes ba-wobble { 0% { transform: rotate(8deg) scale(.4); opacity: 0; } 50% { transform: rotate(-4deg) scale(1.15); opacity: 1; } 100% { transform: rotate(8deg) scale(1); opacity: 1; } }
@keyframes ba-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ba-rise { from { transform: translateY(24px) scale(.96); opacity: 0; } to { transform: translateY(0) scale(1); opacity: 1; } }
.ba-float { animation: ba-float 1.3s ease-out forwards; }
.ba-shake { animation: ba-shake .45s ease-in-out; }
.ba-banner { animation: ba-banner 1.4s ease-out forwards; }
.ba-card-in { animation: ba-card-in .55s cubic-bezier(.2,.9,.3,1.2) both; }
.ba-wobble { animation: ba-wobble .5s ease-out both; }
.ba-fade { animation: ba-fade .2s ease-out both; }
.ba-rise { animation: ba-rise .3s cubic-bezier(.2,.9,.3,1.1) both; }
@media (prefers-reduced-motion: reduce) { .ba-float, .ba-shake, .ba-banner, .ba-card-in, .ba-wobble, .ba-rise { animation-duration: .01s; } }
`;

// ===== Helper =====
const actionKey = (a) => (a ? `${a.turn}-${a.user_id}-${a.card}-${a.value}-${a.target_user_id}` : '');

function useMediaQuery(query) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatch(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return match;
}

function useSecondsLeft(deadline) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!deadline) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [deadline]);
  if (!deadline) return null;
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000));
}

const formatTime = (s) => (s === null ? '–:––' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

// Kalimat untuk satu baris Log battle
function describeLog(entry, myId, isFfa) {
  const who = entry.user_id === myId ? 'Kamu' : entry.name || 'Lawan';
  if (entry.type === 'surrender') return { text: `${who} menyerah`, color: COLORS.dim };
  if (entry.type === 'timeout') return { text: `Waktu ${who.toLowerCase() === 'kamu' ? 'kamu' : who} habis`, color: COLORS.dim };
  if (entry.type === 'eliminated') return { text: `${who === 'Kamu' ? 'Kamu' : who} tereliminasi`, color: COLORS.pink };

  const trivia = entry.correct ? 'trivia benar' : 'trivia salah';
  let effect;
  if (entry.effect_type === 'damage') {
    const target = isFfa && entry.target_name ? ` ${entry.target_user_id === myId ? 'kamu' : entry.target_name}` : '';
    effect = `→${target} −${entry.value}`;
  } else {
    const ally = entry.target_user_id && entry.target_user_id !== entry.user_id
      ? ` → ${entry.target_user_id === myId ? 'kamu' : entry.target_name}`
      : '';
    effect = entry.effect_type === 'heal' ? `+${entry.value} HP${ally}` : `+${entry.value} shield${ally}`;
  }

  const mine = entry.user_id === myId;
  const color = mine ? COLORS.green : entry.effect_type === 'damage' ? COLORS.pink : entry.effect_type === 'shield' ? COLORS.cyan : COLORS.muted;
  return { text: `${who}: ${entry.card} ${effect} (${trivia})`, color };
}

/* ================= Bagian-bagian arena ================= */

function FloatingNumbers({ items }) {
  return items.map((fx) => (
    <span
      key={fx.id}
      className="ba-float pointer-events-none absolute left-1/2 top-2 z-20 flex flex-col items-center font-display font-extrabold leading-none"
      style={{ color: fx.color, textShadow: `0 4px 0 ${COLORS.ink}` }}
      aria-hidden
    >
      {fx.crit && <span className="mb-1 text-sm tracking-wide" style={{ color: COLORS.yellow }}>KRITIKAL!</span>}
      <span className="text-4xl">{fx.text}</span>
    </span>
  ));
}

// Kotak kecil satu lawan, dipakai kalau lawannya lebih dari satu di layar < lg (FFA / 2v2)
function MiniStats({ player, out, hpColor, avatar }) {
  return (
    <>
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        {avatar}
        <span className="line-clamp-2 min-w-0 flex-1 break-words font-display text-[13px] font-extrabold leading-4 sm:text-base sm:leading-5" title={player.name}>{player.name}</span>
      </div>
      <HpBar hp={player.hp} shield={player.shield} color={hpColor} height={10} />
      <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-bold">
        <span style={{ color: out ? COLORS.dim : hpColor }}>{out ? 'OUT' : `${player.hp} HP`}</span>
        {!out && player.shield > 0 && <span className="text-da-cyan">+{player.shield}</span>}
      </div>
      {!out && (
        <div className="hidden flex-wrap gap-x-2.5 font-mono text-[10px] text-da-muted sm:flex">
          <span>tangan {player.hand_count}</span>
          <span>deck {player.draw_count}</span>
        </div>
      )}
    </>
  );
}

function OpponentPanel({ player, index, compact, mini, isTurn, isTeammate, targetable, isTarget, onTarget, fx, shaking }) {
  const out = player.is_eliminated;
  const hpColor = isTeammate ? COLORS.green : COLORS.pink;
  const targetColor = isTeammate ? COLORS.green : COLORS.pink; // rekan = target heal/shield, lawan = target serangan
  const Root = targetable ? 'button' : 'div';

  return (
    <Root
      type={targetable ? 'button' : undefined}
      onClick={targetable ? () => onTarget(player.user_id) : undefined}
      className={[
        'relative w-full text-left transition-transform',
        targetable && 'cursor-pointer hover:-translate-y-1',
        shaking && 'ba-shake',
      ].filter(Boolean).join(' ')}
      aria-label={targetable ? `${isTeammate ? 'Pilih' : 'Serang'} ${player.name}` : undefined}
    >
      <Panel
        className={[
          mini ? 'flex flex-col gap-1.5 rounded-[14px] px-2.5 pb-2 pt-2.5' : 'flex items-center gap-4',
          !mini && (compact ? 'px-4 py-3' : 'py-3.5 pl-[18px] pr-5'),
          out && 'opacity-50',
        ].filter(Boolean).join(' ')}
        style={isTarget || targetable ? { borderColor: targetColor, boxShadow: `0 0 0 3px ${targetColor}55, 0 7px 0 0 ${COLORS.ink}` } : isTurn ? { boxShadow: `0 0 0 3px ${COLORS.yellow}88, 0 7px 0 0 ${COLORS.ink}` } : undefined}
      >
        {mini ? (
          <MiniStats
            player={player}
            out={out}
            hpColor={hpColor}
            avatar={<Avatar name={player.name} src={player.avatar_url} color={isTeammate ? COLORS.green : avatarColor(index)} size={28} dimmed={out} className="!border-2" />}
          />
        ) : (
        <>
        <Avatar name={player.name} src={player.avatar_url} color={isTeammate ? COLORS.green : avatarColor(index)} size={compact ? 44 : 64} dimmed={out} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className={`truncate font-display font-extrabold leading-6 ${compact ? 'text-base' : 'text-xl'} ${out ? 'text-da-dim' : 'text-da-text'}`} title={player.name}>
                {player.name}
              </span>
              {isTeammate && <Tag color={COLORS.green} className="shrink-0">rekan</Tag>}
            </span>
            <span className="shrink-0 font-mono text-[13px] font-bold" style={{ color: out ? COLORS.dim : hpColor }}>
              {out ? 'TERELIMINASI' : `HP ${player.hp} / ${HP_MAX}`}
            </span>
          </div>
          <HpBar hp={player.hp} shield={player.shield} color={hpColor} />
          <div className={`flex flex-wrap gap-y-0.5 font-mono text-[11px] font-medium text-da-muted ${compact ? 'gap-x-2.5' : 'gap-x-3'}`}>
            {out ? (
              <span>urutan dilewati</span>
            ) : (
              <>
                <span className="text-da-cyan">shield {player.shield}</span>
                <span>tangan {player.hand_count}</span>
                <span>deck {player.draw_count}</span>
                <span>buang {player.discard_count}</span>
              </>
            )}
          </div>
        </div>
        </>
        )}
      </Panel>
      {isTarget && (
        <span className={`absolute -top-3 rotate-3 ${mini ? 'right-1' : 'right-4'}`}><Tag color={targetColor} outlined>◎ TARGET</Tag></span>
      )}
      <FloatingNumbers items={fx} />
    </Root>
  );
}

function OpponentHand({ count }) {
  const shown = Math.min(count, 5);
  return (
    <div className="relative hidden h-[96px] w-[200px] shrink-0 lg:block" aria-label={`Lawan memegang ${count} kartu`}>
      {Array.from({ length: shown }, (_, i) => {
        const offset = i - (shown - 1) / 2;
        return (
          <div key={i} className="absolute top-1" style={{ left: 68 + offset * 46, transform: `rotate(${offset * 10}deg)` }}>
            <CardBack size={4.2} />
          </div>
        );
      })}
    </div>
  );
}

function PlayerPanel({ player, ram, fx, shaking }) {
  return (
    <div className={`relative ${shaking ? 'ba-shake' : ''}`}>
      <Panel className="flex flex-col gap-3 rounded-[20px] py-4 pl-[18px] pr-5">
        <div className="flex items-center gap-3">
          <Avatar name={player.name} src={player.avatar_url} color={COLORS.cyan} />
          <div className="min-w-0">
            <p className="truncate font-display text-[19px] font-extrabold leading-6 text-da-text">{player.name}</p>
            <p className="font-mono text-xs font-bold text-da-cyan">HP {player.hp} / {HP_MAX} · shield {player.shield}</p>
          </div>
        </div>
        <HpBar hp={player.hp} shield={player.shield} color={COLORS.green} />
        <div className="flex flex-col gap-1.5">
          <div className="flex items-end justify-between gap-2">
            <span className="font-display text-base font-extrabold text-da-text">RAM {ram} / {RAM_MAX}</span>
            <span className="font-mono text-[10px] text-da-dim">sisa hangus di akhir giliran</span>
          </div>
          <RamPips ram={ram} max={RAM_MAX} />
        </div>
      </Panel>
      <FloatingNumbers items={fx} />
    </div>
  );
}

function BattleLog({ entries, myId, isFfa, short = false, className = '' }) {
  return (
    <Panel className={`flex-col gap-2 rounded-[16px] px-4 pb-4 pt-3.5 ${className}`}>
      <p className="font-display text-base font-extrabold text-da-text">Log battle</p>
      {entries.length === 0 && <p className="font-mono text-[11px] text-da-dim">Belum ada aksi. Mainkan kartu pertama!</p>}
      <ul className={`flex flex-col gap-2 overflow-y-auto pr-1 ${short ? 'max-h-[110px]' : 'max-h-[180px]'}`}>
        {entries.map((entry, i) => {
          const { text, color } = describeLog(entry, myId, isFfa);
          return (
            <li key={`${entry.turn}-${i}-${entry.type}`} className={`flex gap-2 text-[11px] ${i === 0 ? 'ba-fade' : ''}`}>
              <span className="shrink-0 font-mono font-bold text-da-dim">G{entry.turn}</span>
              <span className="font-mono leading-[15px]" style={{ color }}>{text}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

// big = layar lebar dan cukup tinggi; selain itu area kartu dibuat pendek supaya tangan tetap terlihat
function PlayZone({ action, myId, big }) {
  const key = actionKey(action);
  if (!action) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 text-center ${big ? 'h-[250px]' : 'h-[150px]'}`}>
        <div className={`flex items-center justify-center rounded-[14px] border-2 border-dashed border-da-line ${big ? 'h-[210px] w-[150px]' : 'h-[130px] w-[94px]'}`}>
          <span className="font-mono text-xs text-da-faint">area kartu</span>
        </div>
      </div>
    );
  }

  const info = effectInfo(action.effect_type);
  const sign = action.effect_type === 'damage' ? '−' : '+';
  const who = action.user_id === myId ? 'kamu' : action.name;
  const targetLabel = action.target_user_id === myId ? 'kamu' : action.target_name;
  const summary = action.effect_type === 'damage'
    ? `${targetLabel}: −${action.value} HP`
    : action.effect_type === 'heal' ? `${targetLabel}: +${action.value} HP` : `${targetLabel}: +${action.value} shield`;

  return (
    <div className="relative flex flex-col items-center gap-2" key={key}>
      <div className="ba-card-in relative">
        {action.card_info ? (
          <GameCard card={action.card_info} size={big ? 'sm' : 'xs'} style={{ opacity: 0.95 }} />
        ) : (
          <CardBack size={big ? 'sm' : 'xs'} />
        )}
        <span
          className={`ba-wobble absolute top-4 font-display font-extrabold leading-none ${big ? '-right-24 text-[44px]' : '-right-16 text-[34px]'}`}
          style={{ color: action.correct ? COLORS.yellow : info.color, textShadow: `0 4px 0 ${COLORS.ink}` }}
        >
          {sign}{action.value}
        </span>
        {action.correct && (
          <span className={`ba-wobble absolute ${big ? '-right-28 top-16' : '-right-16 top-14'}`}><Tag color={COLORS.yellow} outlined>KRITIKAL ×{CRIT_MULTIPLIER}</Tag></span>
        )}
      </div>
      <Chip className="max-w-full text-center text-[11px]">kartu terakhir ({who}) · {summary}</Chip>
    </div>
  );
}

function HandFan({ hand, ram, canPlay, wide, tall, onPlay, selectedId }) {
  const n = hand.length;
  if (n === 0) {
    return <p className="py-10 text-center font-mono text-xs text-da-dim">Tidak ada kartu di tangan.</p>;
  }

  return (
    <div className="flex items-end justify-center pt-4" style={{ minHeight: wide ? (tall ? 280 : 240) : 190 }}>
      {hand.map((card, i) => {
        const offset = i - (n - 1) / 2;
        const tooExpensive = Number(card.cost) > Number(ram);
        return (
          <div
            key={card.inventory_id}
            className="relative transition-transform duration-200"
            style={{
              transform: `rotate(${offset * 6}deg) translateY(${Math.abs(offset) * 14}px)`,
              // kartu xs lebarnya 120px; tumpukan dihitung dari lebar layar (min. -6px, maks. -40px per sisi)
              margin: wide || n < 2 ? '0 6px' : `0 max(-40px, min(-6px, calc((100vw - 40px - ${n * 120}px) / ${2 * (n - 1)})))`,
              zIndex: selectedId === card.inventory_id ? 10 : 1,
            }}
          >
            {canPlay && tooExpensive && (
              <span className="absolute -top-4 left-1/2 z-10 -translate-x-1/2 rotate-6"><Tag color={COLORS.pink} outlined>RAM kurang</Tag></span>
            )}
            <GameCard
              card={card}
              size={wide ? (tall ? 'md' : 'sm') : 'xs'}
              interactive={canPlay && !tooExpensive}
              disabled={!canPlay || tooExpensive}
              selected={selectedId === card.inventory_id}
              onClick={() => onPlay(card)}
            />
          </div>
        );
      })}
    </div>
  );
}

function TurnOrder({ order, players, currentId, myId }) {
  const byId = Object.fromEntries(players.map((p) => [p.user_id, p]));
  const others = players.filter((p) => p.user_id !== myId);
  const eliminated = players.filter((p) => p.is_eliminated).map((p) => p.user_id);
  const ids = [...order, ...eliminated.filter((id) => !order.includes(id))];

  return (
    <div className="flex items-center gap-1.5 rounded-[10px] border-2 border-da-line bg-da-panel px-2.5 py-1.5" aria-label="Urutan giliran">
      <span className="mr-1 font-mono text-[11px] text-da-muted">urutan:</span>
      {ids.map((id, i) => {
        const p = byId[id];
        if (!p) return null;
        const active = id === currentId;
        return (
          <React.Fragment key={id}>
            {i > 0 && <span className="text-[10px] text-da-faint">›</span>}
            <span
              className="flex size-7 items-center justify-center overflow-hidden rounded-[7px] border-2 font-display text-[11px] font-extrabold"
              style={{
                background: p.is_eliminated ? COLORS.line : id === myId ? COLORS.cyan : avatarColor(others.indexOf(p)),
                color: p.is_eliminated ? COLORS.dim : COLORS.ink,
                borderColor: active ? COLORS.yellow : COLORS.ink,
                boxShadow: active ? `0 0 0 2px ${COLORS.yellow}66` : 'none',
              }}
              title={p.name}
            >
              {p.avatar_url && !p.is_eliminated
                ? <img src={p.avatar_url} alt="" className="size-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                : initials(p.name)}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

/* ================= Modal trivia ================= */

function TriviaModal({ question, card, secondsLeft, picked, setPicked, onSubmit, feedback, onContinue, busy }) {
  const firstOption = useRef(null);
  useEffect(() => { firstOption.current?.focus(); }, [question?.id]);

  const options = Object.entries(question?.options || {});
  const result = feedback?.result;
  const answered = Boolean(result);
  const correctLetter = result?.correct_answer;
  // Hanya dikirim server untuk akun admin pemain (hak akses answer_hint)
  const hintLetter = answered ? null : question?.answer_hint;
  const base = Number(card?.attack ?? 0);
  const boosted = Math.round(base * CRIT_MULTIPLIER);
  const info = effectInfo(card?.effect_type);
  const sign = card?.effect_type === 'damage' ? '−' : '+';

  const barColor = answered ? (result.correct ? COLORS.green : COLORS.pink) : COLORS.yellow;
  const barWidth = answered ? 100 : Math.max(0, Math.min(100, ((secondsLeft ?? TURN_SECONDS) / TURN_SECONDS) * 100));

  return (
    <div className="ba-fade fixed inset-0 z-40 flex overflow-y-auto bg-[#0a0c1a]/70 p-3 backdrop-blur-[2px] sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="trivia-title" className="ba-rise m-auto w-full max-w-[740px]">
        <Panel className="flex flex-col gap-4 rounded-[20px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {question?.category && <CategoryBadge category={question.category} />}
              {card && (
                <span className="inline-flex items-center gap-2 rounded-[10px] border-2 border-da-line bg-da-inset px-2 py-1">
                  <span className="flex size-5 items-center justify-center rounded-full border-2 border-da-ink bg-da-cyan font-display text-[11px] font-extrabold text-da-ink">{card.cost}</span>
                  <span className="font-body text-sm font-bold text-da-text">{card.name}</span>
                  <EffectBadge type={card.effect_type} value={card.attack} className="text-[10px]" />
                </span>
              )}
            </div>
            <span className="font-mono text-lg font-bold" style={{ color: answered ? COLORS.dim : (secondsLeft ?? 99) <= 10 ? COLORS.pink : COLORS.yellow }}>
              {answered ? 'selesai' : formatTime(secondsLeft)}
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-da-inset">
            <div className="h-full rounded-full transition-[width] duration-300 ease-linear" style={{ width: `${barWidth}%`, background: barColor }} />
          </div>

          <h2 id="trivia-title" className="font-display text-xl font-extrabold leading-snug text-da-text sm:text-[22px]">
            {question?.question || 'Jawab soal untuk menjalankan kartu.'}
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map(([letter, text], i) => {
              const isPicked = picked === letter;
              const isCorrect = answered && letter === correctLetter;
              const isWrongPick = answered && isPicked && !result.correct;
              const faded = answered && !isCorrect && !isWrongPick;
              const isHint = letter === hintLetter;

              let border = COLORS.ink;
              let bg = COLORS.panel2;
              let keyBg = COLORS.inset;
              let keyColor = COLORS.muted;
              if (isCorrect) { border = COLORS.green; bg = '#1b3a2c'; keyBg = COLORS.green; keyColor = COLORS.ink; }
              else if (isWrongPick) { border = COLORS.pink; bg = '#3a1b2c'; keyBg = COLORS.pink; keyColor = COLORS.ink; }
              else if (isPicked) { border = COLORS.cyan; keyBg = COLORS.cyan; keyColor = COLORS.ink; }
              else if (isHint) { border = COLORS.yellow; }

              return (
                <button
                  key={letter}
                  ref={i === 0 ? firstOption : undefined}
                  type="button"
                  disabled={answered || busy}
                  onClick={() => { setPicked(letter); playSfx('select'); }}
                  className="flex min-h-[54px] cursor-pointer items-center gap-3 rounded-[12px] border-3 px-3 py-2 text-left transition-colors disabled:cursor-default"
                  style={{ borderColor: border, background: bg, opacity: faded ? 0.55 : 1, boxShadow: isPicked && !answered ? `0 0 0 2px ${COLORS.cyan}55` : 'none' }}
                  aria-pressed={isPicked}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] font-display text-sm font-extrabold" style={{ background: keyBg, color: keyColor }}>
                    {letter}
                  </span>
                  <span className="min-w-0 flex-1 font-mono text-[15px] text-da-text">{text}</span>
                  {isHint && <Tag color={COLORS.yellow}>kunci · admin</Tag>}
                  {isPicked && !answered && <Tag color={COLORS.cyan}>dipilih</Tag>}
                  {isCorrect && <Tag color={COLORS.green}>{isPicked ? 'BENAR' : 'jawaban benar'}</Tag>}
                  {isWrongPick && <Tag color={COLORS.pink}>jawabanmu</Tag>}
                </button>
              );
            })}
          </div>

          {!answered ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                <p className="font-mono text-xs font-bold text-da-green">
                  Benar → efek ×{CRIT_MULTIPLIER} ({info.short} {base} → {boosted})
                </p>
                <p className="font-mono text-[10px] text-da-dim">waktu habis = dianggap salah · kunci dicek di server</p>
              </div>
              <Button variant="cta" onClick={onSubmit} disabled={!picked || busy}>
                {busy ? 'Mengecek...' : 'Kunci jawaban'}
              </Button>
            </div>
          ) : (
            <div
              className="flex flex-wrap items-center gap-4 rounded-[14px] border-3 p-4"
              style={{ borderColor: result.correct ? COLORS.green : COLORS.pink, background: result.correct ? '#1b3a2c' : '#3a1b2c' }}
              role="status"
            >
              <div className="min-w-[200px] flex-1">
                <p className="font-display text-lg font-extrabold" style={{ color: result.correct ? COLORS.green : COLORS.pink }}>
                  {result.correct ? `Benar! Serangan kritikal ×${CRIT_MULTIPLIER}` : picked ? 'Kurang tepat — efek dasar' : 'Waktu habis — efek dasar'}
                </p>
                <p className="font-body text-sm text-da-text">
                  {card?.name}: {info.short} {base}{result.correct ? ` → ${result.value}` : ` tetap ${result.value}`}.
                  {result.target_eliminated && ' Target tereliminasi!'}
                </p>
              </div>
              <span className="font-display text-4xl font-extrabold" style={{ color: result.correct ? COLORS.green : COLORS.pink }}>
                {sign}{result.value}
              </span>
              <Button variant="cta" onClick={onContinue}>Lanjut →</Button>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ================= Modal lain ================= */

function ConfirmSurrender({ onCancel, onConfirm, busy }) {
  return (
    <div className="ba-fade fixed inset-0 z-50 flex overflow-y-auto bg-[#0a0c1a]/70 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="surrender-title" className="ba-rise m-auto w-full max-w-[420px]">
        <Panel className="flex flex-col gap-4 p-6 text-center">
          <h2 id="surrender-title" className="font-display text-2xl font-extrabold text-da-text">Yakin menyerah?</h2>
          <p className="font-body text-sm text-da-muted">Kamu langsung kalah dan tereliminasi dari match ini.</p>
          <div className="flex justify-center gap-3">
            <Button variant="ghost" onClick={onCancel} disabled={busy}>Batal</Button>
            <Button variant="danger" onClick={onConfirm} disabled={busy} className="border-da-pink">Ya, menyerah</Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ResultOverlay({ me, players, isTeam, onLobby, onHistory }) {
  const won = Boolean(me?.is_winner);
  const ffa = players.length > 2 && !isTeam;
  const title = won ? 'VICTORY!' : 'DEFEAT';
  const color = won ? COLORS.yellow : COLORS.pink;

  return (
    <div className="ba-fade fixed inset-0 z-50 flex overflow-y-auto bg-[#0a0c1a]/75 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="result-title" className="ba-rise m-auto w-full max-w-[420px]">
        <Panel className="flex flex-col items-center gap-4 rounded-[22px] p-6 text-center sm:p-8">
          <Chip>{ffa ? `Free-For-All · ${players.length} pemain` : isTeam ? 'Tim 2v2' : 'Match 1v1'}</Chip>
          <h2 id="result-title" className="ba-wobble font-display text-6xl font-extrabold leading-none" style={{ color, textShadow: `0 5px 0 ${COLORS.ink}`, transform: 'rotate(-2deg)' }}>
            {title}
          </h2>
          {ffa && me?.placement && (
            <Tag color={won ? COLORS.yellow : COLORS.panel2} textColor={won ? COLORS.ink : COLORS.text} outlined>
              Peringkat #{me.placement} / {players.length}
            </Tag>
          )}
          <p className="font-body text-base text-da-muted">
            {isTeam
              ? won ? 'Tim lawan tumbang. Kerja sama yang bagus!' : 'Semua anggota timmu tumbang. Coba lagi bareng rekanmu!'
              : won ? 'Semua lawan tumbang. Kerja bagus!' : 'HP-mu habis. Coba lagi dan jawab trivia lebih banyak!'}
          </p>
          <div className="mt-2 grid w-full grid-cols-2 gap-3">
            <Button variant="cta" size="lg" className="text-lg" onClick={onLobby}>Main lagi</Button>
            <Button variant="ghost" size="lg" className="text-lg" onClick={onHistory}>Riwayat</Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ================= Halaman ================= */

export default function BattlePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, checkRoom, playCard, answerQuestion, endTurn, surrender, refreshUser, refreshHistory } = useGame();
  const wide = useMediaQuery('(min-width: 1024px)');
  const tall = useMediaQuery('(min-height: 861px)'); // layar laptop pendek (mis. 1366×768) memakai ukuran kartu lebih kecil

  // Kode room dari Lobby, atau dari sessionStorage kalau halaman di-refresh
  const roomCode = useMemo(() => {
    const fromLobby = location.state?.roomCode;
    if (fromLobby) {
      try { sessionStorage.setItem(ROOM_KEY, fromLobby); } catch { /* abaikan */ }
      return fromLobby;
    }
    try { return sessionStorage.getItem(ROOM_KEY); } catch { return null; }
  }, [location.state]);

  const [state, setState] = useState(null);
  const stateRef = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [question, setQuestion] = useState(null); // { question, inventory_id, target_user_id }
  const [picked, setPicked] = useState(null);
  const [feedback, setFeedback] = useState(null); // { result, state }
  const [targeting, setTargeting] = useState(null); // kartu yang sedang menunggu target
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  const [fx, setFx] = useState([]);
  const [shaking, setShaking] = useState({});
  const [banner, setBanner] = useState(null);
  const autoSubmitted = useRef(false);

  // ----- Terapkan state baru + buat animasi dari perubahan HP/shield -----
  const applyState = useCallback((next) => {
    if (!next) return;
    const prev = stateRef.current;
    stateRef.current = next;
    setState(next);
    if (!prev || !next.players) return;

    const newAction = actionKey(next.last_action) !== actionKey(prev.last_action) ? next.last_action : null;
    const effects = [];
    const shakes = {};

    const sounds = new Set();
    next.players.forEach((p) => {
      const old = prev.players?.find((o) => o.user_id === p.user_id);
      if (!old) return;
      if (p.is_eliminated && !old.is_eliminated) sounds.add('ko');
      const loss = Math.max(0, old.hp - p.hp) + Math.max(0, old.shield - p.shield);
      const healed = Math.max(0, p.hp - old.hp);
      const shielded = Math.max(0, p.shield - old.shield);
      const crit = Boolean(newAction?.correct && newAction.target_user_id === p.user_id);
      const id = `${Date.now()}-${p.user_id}-${Math.random()}`;

      if (loss > 0) { effects.push({ id, userId: p.user_id, text: `−${loss}`, color: crit ? COLORS.yellow : COLORS.pink, crit }); shakes[p.user_id] = true; sounds.add('hit'); }
      if (healed > 0) { effects.push({ id: `${id}-h`, userId: p.user_id, text: `+${healed}`, color: COLORS.green, crit }); sounds.add('heal'); }
      if (shielded > 0) { effects.push({ id: `${id}-s`, userId: p.user_id, text: `+${shielded}`, color: COLORS.cyan, crit }); sounds.add('shield'); }
    });

    // Satu efek suara utama per perubahan (KO > serang > heal > shield)
    const mainSound = ['ko', 'hit', 'heal', 'shield'].find((name) => sounds.has(name));
    if (mainSound) playSfx(mainSound);

    // Match baru selesai → jingle menang / kalah
    if (prev.status !== 'finished' && next.status === 'finished') {
      const meNow = next.players.find((p) => p.user_id === next.me?.user_id);
      setTimeout(() => playSfx(meNow?.is_winner ? 'win' : 'lose'), mainSound ? 600 : 0);
    }

    if (effects.length) {
      setFx((list) => [...list, ...effects]);
      setTimeout(() => setFx((list) => list.filter((f) => !effects.includes(f))), 1400);
    }
    if (Object.keys(shakes).length) {
      setShaking(shakes);
      setTimeout(() => setShaking({}), 500);
    }

    if (next.status === 'ongoing' && prev.current_turn_user_id !== next.current_turn_user_id && next.current_turn_user_id) {
      const mine = next.current_turn_user_id === next.me?.user_id;
      const who = next.players.find((p) => p.user_id === next.current_turn_user_id)?.name;
      setBanner({ id: Date.now(), text: mine ? 'Giliranmu!' : `Giliran ${who || 'lawan'}`, mine });
      if (mine) setTimeout(() => playSfx('your-turn'), mainSound ? 350 : 0);
      setTimeout(() => setBanner(null), 1400);
    }
  }, []);

  // ----- Polling state match -----
  const feedbackRef = useRef(null);
  const checkRoomRef = useRef(checkRoom);
  useEffect(() => {
    feedbackRef.current = feedback;
    checkRoomRef.current = checkRoom;
  });
  const playedAt = useRef(0);

  useEffect(() => {
    if (!roomCode) return undefined;
    let alive = true;
    let timer;

    const nextDelay = () => {
      const s = stateRef.current;
      const botTurn = s?.mode === 'bot' && s?.status === 'ongoing' && s?.current_turn_user_id !== s?.me?.user_id;
      return botTurn ? BOT_POLL_MS : POLL_MS;
    };

    const poll = async () => {
      if (!feedbackRef.current) { // tunggu pemain menekan "Lanjut" supaya animasinya terlihat
        try {
          const latest = await checkRoomRef.current(roomCode);
          if (alive && !feedbackRef.current) {
            applyState(latest);
            if (latest?.me?.pending) {
              setQuestion((old) => old || latest.me.pending);
            } else if (Date.now() - playedAt.current > POLL_MS * 2) {
              setQuestion(null); //soal sudah tidak ada di server (misalnya waktu giliran habis)
            }
          }
        } catch (err) {
          if (alive) setError(err.message);
        }
      }
      if (alive) timer = setTimeout(poll, nextDelay());
    };

    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [roomCode, applyState]);

  // Match selesai: perbarui gold & riwayat, room tidak disimpan lagi
  useEffect(() => {
    if (state?.status !== 'finished') return;
    try { sessionStorage.removeItem(ROOM_KEY); } catch { /* abaikan */ }
    refreshUser?.().catch(() => {});
    refreshHistory?.().catch(() => {});
  }, [state?.status, refreshUser, refreshHistory]);

  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => setError(''), 4000);
    return () => clearTimeout(t);
  }, [error]);

  // ----- Data turunan -----
  const players = state?.players || [];
  const myId = state?.me?.user_id ?? user?.id;
  const me = players.find((p) => p.user_id === myId);
  const myTeam = me?.team_group;
  const isTeam = Boolean(state?.is_team_match);
  const others = players.filter((p) => p.user_id !== myId);
  const enemies = others.filter((p) => !isTeam || p.team_group !== myTeam);
  const aliveEnemies = enemies.filter((p) => !p.is_eliminated);
  const aliveAllies = isTeam ? others.filter((p) => p.team_group === myTeam && !p.is_eliminated) : [];
  const supportTargeting = Boolean(targeting) && targeting.effect_type !== 'damage';
  const isFfa = players.length > 2;
  // 2v2: baris atas hanya lawan, rekan ditaruh di samping panelmu. Mode lain: semua pemain lain di atas.
  const topPlayers = isTeam ? enemies : others;
  const allies = isTeam ? others.filter((p) => p.team_group === myTeam) : [];
  const multi = topPlayers.length > 1;
  const myTurn = state?.status === 'ongoing' && state?.current_turn_user_id === myId && !me?.is_eliminated;
  const ram = state?.me?.ram ?? me?.ram ?? 0;
  const hand = state?.me?.hand || [];
  const secondsLeft = useSecondsLeft(state?.status === 'ongoing' ? state?.turn_deadline : null);
  const canPlay = myTurn && !busy && !question && !targeting;
  const questionCard = question ? hand.find((c) => c.inventory_id === question.inventory_id) || feedback?.card : null;
  const turnPlayer = players.find((p) => p.user_id === state?.current_turn_user_id);

  // ----- Aksi -----
  const doPlay = async (card, targetUserId) => {
    setBusy(true); setError(''); setTargeting(null);
    try {
      playedAt.current = Date.now();
      const response = await playCard(roomCode, card.inventory_id, targetUserId);
      playSfx('card-play');
      playedAt.current = Date.now();
      applyState(response);
      const q = response?.result?.question;
      setPicked(null);
      setFeedback(null);
      autoSubmitted.current = false;
      setQuestion(q ? { question: q, inventory_id: card.inventory_id, target_user_id: response?.result?.target_user_id } : response?.me?.pending || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onPlayCard = (card) => {
    if (!canPlay || Number(card.cost) > Number(ram)) return;
    // Pilih target dulu: serangan saat lawan > 1 (FFA / tim), heal/shield saat masih ada rekan hidup (tim)
    const needsTarget = card.effect_type === 'damage' ? aliveEnemies.length > 1 : aliveAllies.length > 0;
    if (needsTarget) {
      setTargeting(card);
      return;
    }
    doPlay(card);
  };

  const submitAnswer = useCallback(async (answer) => {
    if (busy || feedbackRef.current) return;
    setBusy(true); setError('');
    const card = stateRef.current?.me?.hand?.find((c) => c.inventory_id === question?.inventory_id);
    try {
      const response = await answerQuestion(roomCode, answer);
      playSfx(response?.result?.correct ? 'correct' : 'wrong');
      setFeedback({ result: response.result, state: response, card });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }, [busy, question, answerQuestion, roomCode]);

  // 5 detik terakhir giliranku → bunyi tik tiap detik
  useEffect(() => {
    if (myTurn && secondsLeft !== null && secondsLeft > 0 && secondsLeft <= 5) playSfx('tick');
  }, [myTurn, secondsLeft]);

  // Waktu habis saat modal terbuka → kirim jawaban kosong (dianggap salah)
  useEffect(() => {
    if (question && !feedback && secondsLeft !== null && secondsLeft <= 1 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      submitAnswer(null);
    }
  }, [question, feedback, secondsLeft, submitAnswer]);

  const onContinue = () => {
    const next = feedback?.state;
    setFeedback(null);
    setQuestion(null);
    setPicked(null);
    if (next) applyState(next);
  };

  const onEndTurn = async () => {
    setBusy(true); setError('');
    try { applyState(await endTurn(roomCode)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const onSurrender = async () => {
    setBusy(true); setError('');
    try { applyState(await surrender(roomCode)); setConfirmSurrender(false); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const fxFor = (id) => fx.filter((f) => f.userId === id);

  // ----- Tampilan -----
  if (!roomCode) {
    return (
      <ArenaBackground>
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="font-display text-3xl font-extrabold">Belum ada match</h1>
          <p className="text-da-muted">Buat atau masuk room dulu dari Lobby.</p>
          <Button variant="cta" onClick={() => navigate('/lobby')}>Ke Lobby</Button>
        </div>
      </ArenaBackground>
    );
  }

  const modeLabel = state?.mode === 'bot' ? 'vs AI Bot' : isTeam ? 'Tim 2v2' : isFfa ? `Free-For-All · ${players.length} pemain` : 'PvP 1v1';

  return (
    <ArenaBackground>
      <style>{BATTLE_CSS}</style>

      {/* ===== Bar atas ===== */}
      <header className="relative z-10 mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <Chip className="min-w-0 max-w-[calc(100%-170px)] sm:max-w-none"><span className="min-w-0 truncate">{modeLabel} · room {roomCode}</span></Chip>
        <Panel className="order-3 flex w-full items-center justify-center gap-3 rounded-[12px] px-4 py-1.5 shadow-[0_4px_0_0_#0a0c1a] sm:order-none sm:w-auto">
          <span className="shrink-0 whitespace-nowrap font-mono text-[13px] font-bold text-da-dim">GILIRAN {state?.turn_number || '–'}</span>
          {state?.status === 'ongoing' && (
            myTurn
              ? <span className="rounded-[8px] border-2 border-da-ink bg-da-cyan px-2.5 py-0.5 font-display text-base font-extrabold text-da-ink">Giliranmu</span>
              : <span className="max-w-[150px] truncate rounded-[8px] border-2 border-da-line bg-da-inset px-2.5 py-0.5 font-display text-base font-extrabold text-da-muted sm:max-w-[220px]" title={turnPlayer?.name}>{turnPlayer?.name || 'Lawan'}</span>
          )}
          <span className="font-mono text-lg font-bold" style={{ color: secondsLeft !== null && secondsLeft <= 10 ? COLORS.pink : COLORS.yellow }}>
            {formatTime(secondsLeft)}
          </span>
        </Panel>
        <div className="flex shrink-0 items-center gap-2">
          <SoundToggle />
          <Button variant="danger" size="sm" onClick={() => setConfirmSurrender(true)} disabled={busy || state?.status !== 'ongoing' || me?.is_eliminated}>
            Menyerah
          </Button>
        </div>
      </header>

      {error && (
        <div role="alert" className="ba-fade fixed left-1/2 top-16 z-[60] -translate-x-1/2 rounded-[12px] border-3 border-da-ink bg-da-pink px-4 py-2 font-body text-sm font-bold text-da-ink shadow-pop-sm">
          {error}
        </div>
      )}

      {!state ? (
        <p className="py-32 text-center font-mono text-sm text-da-cyan">Memuat arena...</p>
      ) : state.status === 'waiting' ? (
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
          <h1 className="font-display text-3xl font-extrabold">Menunggu lawan...</h1>
          <p className="text-da-muted">Bagikan kode room ini ke temanmu.</p>
          <span className="rounded-[14px] border-3 border-da-ink bg-da-panel px-6 py-3 font-mono text-3xl font-bold tracking-[0.2em] text-da-cyan shadow-pop">{roomCode}</span>
          <p className="font-mono text-xs text-da-dim">{players.length} / {state.max_players} pemain</p>
        </div>
      ) : (
        <main className="relative mx-auto flex max-w-[1440px] flex-col gap-4 px-4 pb-28 lg:px-8 lg:pb-8">
          {/* ===== Lawan ===== */}
          <section className="flex flex-col items-center gap-3">
            {isFfa && state.turn_order?.length > 0 && (
              <TurnOrder order={state.turn_order} players={players} currentId={state.current_turn_user_id} myId={myId} />
            )}
            <div
              className={multi
                ? `mx-auto grid w-full gap-2.5 sm:gap-4 ${topPlayers.length >= 3 ? 'grid-cols-3 lg:max-w-[1180px]' : 'grid-cols-2 lg:max-w-[860px]'}`
                : 'flex w-full flex-wrap items-center justify-center gap-4 lg:pr-[220px]'}
            >
              {topPlayers.map((p) => {
                const teammate = isTeam && p.team_group === myTeam;
                const targetable = Boolean(targeting) && !p.is_eliminated && (supportTargeting ? teammate : !teammate);
                return (
                  <div key={p.user_id} className={multi ? 'min-w-0' : 'flex w-full max-w-[740px] items-center gap-6'}>
                    <OpponentPanel
                      player={p}
                      index={others.indexOf(p)}
                      compact={multi}
                      mini={multi && !wide}
                      isTurn={state.current_turn_user_id === p.user_id}
                      isTeammate={teammate}
                      targetable={targetable}
                      isTarget={question?.target_user_id === p.user_id}
                      onTarget={(id) => targeting && doPlay(targeting, id)}
                      fx={fxFor(p.user_id)}
                      shaking={shaking[p.user_id]}
                    />
                    {!multi && <OpponentHand count={p.hand_count} />}
                  </div>
                );
              })}
            </div>
          </section>

          {/* ===== Tengah: kartu terakhir + log ===== */}
          <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_288px]">
            <div className="relative flex justify-center lg:pl-[288px]">
              {/* Banner pilih target (FFA / 2v2): melayang di atas area kartu supaya layout tidak bergeser */}
              {targeting && (
                <div
                  className="ba-rise absolute inset-x-0 top-0 z-10 mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-[14px] border-3 bg-da-panel px-4 py-2.5 shadow-pop sm:px-5 sm:py-3"
                  style={{ borderColor: supportTargeting ? COLORS.green : COLORS.pink }}
                >
                  <span className="font-display text-xl font-extrabold" style={{ color: supportTargeting ? COLORS.green : COLORS.pink }}>
                    {supportTargeting ? 'Pilih rekan' : 'Pilih target'}
                  </span>
                  <span className="font-body text-sm text-da-text">untuk {targeting.name} ({effectInfo(targeting.effect_type).short} {targeting.attack}) · lalu jawab trivia</span>
                  {supportTargeting && (
                    <Button size="sm" onClick={() => doPlay(targeting)}>Diri sendiri</Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => setTargeting(null)}>Batal</Button>
                </div>
              )}
              <PlayZone action={state.last_action} myId={myId} big={wide && tall} />
            </div>
            {/* desktop: log di samping area kartu; HP: log dipindah ke paling bawah */}
            <BattleLog entries={state.log || []} myId={myId} isFfa={isFfa} short={!tall} className={`hidden lg:flex ${tall ? 'lg:min-h-[236px]' : ''}`} />
          </section>

          <div className="h-0.5 w-full bg-da-line" aria-hidden />

          {/* ===== Bawah: pemain, tangan, tumpukan ===== */}
          <section className="grid grid-cols-1 items-end gap-6 lg:grid-cols-[360px_minmax(0,1fr)_230px]">
            <div className="order-2 flex flex-col gap-3 lg:order-1">
              {allies.map((p) => (
                <OpponentPanel
                  key={p.user_id}
                  player={p}
                  index={others.indexOf(p)}
                  compact
                  isTurn={state.current_turn_user_id === p.user_id}
                  isTeammate
                  targetable={supportTargeting && !p.is_eliminated}
                  isTarget={question?.target_user_id === p.user_id}
                  onTarget={(id) => targeting && doPlay(targeting, id)}
                  fx={fxFor(p.user_id)}
                  shaking={shaking[p.user_id]}
                />
              ))}
              {me && <PlayerPanel player={me} ram={ram} fx={fxFor(myId)} shaking={shaking[myId]} />}
            </div>

            <div className="order-1 flex flex-col items-center gap-2 lg:order-2">
              <p className="font-mono text-xs text-da-dim">
                {me?.is_eliminated ? 'Kamu sudah tereliminasi · menonton' : myTurn ? 'klik kartu → jawab trivia → efek diterapkan' : `menunggu giliran ${turnPlayer?.name || 'lawan'}...`}
              </p>
              <HandFan hand={hand} ram={ram} canPlay={canPlay} wide={wide} tall={tall} onPlay={onPlayCard} selectedId={targeting?.inventory_id ?? question?.inventory_id} />
            </div>

            <div className="order-3 flex flex-col items-center gap-3.5 lg:items-stretch">
              <div className="flex justify-center gap-[18px]">
                <CardPile count={me?.draw_count ?? 0} label="Draw pile" />
                <CardPile count={me?.discard_count ?? 0} label="Discard" faded highlight={false} />
              </div>
              <p className="text-center font-mono text-[10px] text-da-dim">draw pile habis → discard dikocok ulang</p>
              <div className="fixed inset-x-0 bottom-0 z-20 flex justify-center border-t-3 border-da-ink bg-da-panel/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 lg:static lg:z-auto lg:block lg:border-0 lg:bg-transparent lg:p-0">
                <Button variant="cta" size="lg" className="w-full max-w-[360px] lg:max-w-none" onClick={onEndTurn} disabled={!myTurn || busy || Boolean(question) || Boolean(targeting)}>
                  Akhiri giliran →
                </Button>
              </div>
            </div>
          </section>

          <BattleLog entries={state.log || []} myId={myId} isFfa={isFfa} className="flex lg:hidden" />
        </main>
      )}

      {/* ===== Banner giliran ===== */}
      {banner && (
        <div key={banner.id} className="ba-banner pointer-events-none fixed left-1/2 top-1/2 z-30" aria-live="polite">
          <span
            className="block whitespace-nowrap rounded-[18px] border-3 border-da-ink px-5 py-2.5 font-display text-3xl font-extrabold shadow-pop-lg sm:px-8 sm:py-3 sm:text-5xl"
            style={{ background: banner.mine ? COLORS.cyan : COLORS.panel, color: banner.mine ? COLORS.ink : COLORS.text }}
          >
            {banner.text}
          </span>
        </div>
      )}

      {/* ===== Modal ===== */}
      {question && state?.status === 'ongoing' && (
        <TriviaModal
          question={question.question}
          card={questionCard}
          secondsLeft={secondsLeft}
          picked={picked}
          setPicked={setPicked}
          onSubmit={() => submitAnswer(picked)}
          feedback={feedback}
          onContinue={onContinue}
          busy={busy}
        />
      )}
      {feedback && state?.status !== 'ongoing' && (
        <TriviaModal question={question?.question} card={questionCard} secondsLeft={0} picked={picked} setPicked={() => {}} onSubmit={() => {}} feedback={feedback} onContinue={onContinue} busy={false} />
      )}
      {confirmSurrender && <ConfirmSurrender busy={busy} onCancel={() => setConfirmSurrender(false)} onConfirm={onSurrender} />}
      {state?.status === 'finished' && !feedback && (
        <ResultOverlay me={me} players={players} isTeam={isTeam} onLobby={() => navigate('/lobby')} onHistory={() => navigate('/history')} />
      )}
    </ArenaBackground>
  );
}
