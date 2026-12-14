import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';

// Musik latar: satu lagu untuk halaman pemain (dashboard, gacha, lobby, dst.)
// dan satu lagu untuk halaman battle. Login dan admin tanpa musik.
const TRACKS = {
  lobby: '/audio/lobby.mp3',
  battle: '/audio/battle.mp3',
};
const PLAYER_PATHS = ['/dashboard', '/gacha', '/inventory', '/deck', '/lobby', '/history', '/leaderboard', '/profile'];
const DEFAULT_VOLUME = 0.35;
const FADE_MS = 600;
const STORAGE_KEY = 'devarena:music-muted';
const VOLUME_KEY = 'devarena:music-volume';

function trackFor(pathname) {
  if (pathname === '/battle') return 'battle';
  if (PLAYER_PATHS.includes(pathname)) return 'lobby';
  return null;
}

function readMuted() {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

function readVolume() {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_VOLUME;
  } catch { return DEFAULT_VOLUME; }
}

let muted = readMuted();
let volume = readVolume();
let snapshot = { muted, volume };
let current = null;
const audios = {};
const fades = {};
const listeners = new Set();

function getAudio(name) {
  if (!audios[name]) {
    const audio = new Audio(TRACKS[name]);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audios[name] = audio;
  }
  return audios[name];
}

// naik/turunkan volume perlahan supaya pergantian lagu tidak kaget
function fadeTo(name, target, done) {
  const audio = audios[name];
  if (!audio) return;
  clearInterval(fades[name]);
  const steps = Math.max(1, Math.round(FADE_MS / 30));
  const delta = (target - audio.volume) / steps;
  let n = 0;
  fades[name] = setInterval(() => {
    n += 1;
    audio.volume = n >= steps ? target : Math.min(1, Math.max(0, audio.volume + delta));
    if (n >= steps) {
      clearInterval(fades[name]);
      done?.();
    }
  }, 30);
}

function stop(name) {
  const audio = audios[name];
  if (!audio || audio.paused) return;
  fadeTo(name, 0, () => audio.pause());
}

// Browser memblokir autoplay sebelum ada interaksi; tunggu klik/tombol pertama lalu coba lagi.
let waitingGesture = false;
function resumeOnGesture() {
  if (waitingGesture) return;
  waitingGesture = true;
  const events = ['pointerdown', 'keydown', 'touchstart'];
  const resume = () => {
    waitingGesture = false;
    events.forEach((e) => window.removeEventListener(e, resume, true));
    play();
  };
  events.forEach((e) => window.addEventListener(e, resume, true));
}

function play() {
  if (muted || !current) return;
  const name = current;
  const audio = getAudio(name);
  audio.play()
    .then(() => {
      // halaman/mute bisa berubah selama play() masih menunggu
      if (current === name && !muted) fadeTo(name, volume);
      else audio.pause();
    })
    .catch(() => resumeOnGesture());
}

function setTrack(name) {
  if (name === current) return;
  if (current) stop(current);
  current = name;
  if (!name) return;
  // lagu battle selalu mulai dari awal tiap masuk pertandingan
  if (name === 'battle' && audios.battle) audios.battle.currentTime = 0;
  play();
}

const emit = () => { snapshot = { muted, volume }; listeners.forEach((fn) => fn()); };

const musicStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => snapshot,
  toggle() {
    muted = !muted;
    try { localStorage.setItem(STORAGE_KEY, muted ? '1' : '0'); } catch { /* storage penuh/diblokir */ }
    if (muted) {
      if (current) stop(current);
    } else {
      play();
    }
    emit();
  },
  // geser slider → volume lagu yang sedang diputar langsung berubah
  setVolume(value) {
    volume = Math.min(1, Math.max(0, value));
    try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch { /* storage penuh/diblokir */ }
    const audio = current && audios[current];
    if (audio && !muted && !audio.paused) {
      clearInterval(fades[current]);
      audio.volume = volume;
    }
    emit();
  },
};

function VolumeSlider({ value, disabled }) {
  return (
    <label className={`flex items-center gap-2.5 ${disabled ? 'opacity-40' : ''}`}>
      <span className="font-mono text-[11px] text-da-dim" aria-hidden>vol</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        disabled={disabled}
        onChange={(e) => musicStore.setVolume(Number(e.target.value) / 100)}
        aria-label="Volume musik"
        className="h-2 min-w-0 flex-1 cursor-pointer accent-[#22d3ee] disabled:cursor-not-allowed"
      />
      <span className="w-9 text-right font-mono text-[11px] text-da-text">{Math.round(value * 100)}%</span>
    </label>
  );
}

// Dipasang sekali di dalam <BrowserRouter>; memilih lagu dari URL.
export function BackgroundMusic() {
  const { pathname } = useLocation();
  useEffect(() => { setTrack(trackFor(pathname)); }, [pathname]);
  return null;
}

// Tombol 🔊 membuka panel kecil: nyala/mati musik + slider volume.
// withLabel: versi lebar untuk menu HP di navbar (tombol + slider langsung terlihat).
export function SoundToggle({ className = '', withLabel = false }) {
  const { muted: isMuted, volume: vol } = useSyncExternalStore(musicStore.subscribe, musicStore.get);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const muteButton = (
    <button
      type="button"
      onClick={musicStore.toggle}
      className="flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[12px] border-2 border-da-line bg-da-inset px-4 font-display text-base font-bold text-da-text hover:border-da-cyan"
      aria-label={isMuted ? 'Nyalakan musik' : 'Matikan musik'}
      aria-pressed={!isMuted}
    >
      <span aria-hidden>{isMuted ? '🔇' : '🔊'}</span>
      <span>{isMuted ? 'Musik mati' : 'Musik nyala'}</span>
    </button>
  );

  if (withLabel) {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        {muteButton}
        <div className="min-w-0 flex-1"><VolumeSlider value={vol} disabled={isMuted} /></div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border-2 border-da-line bg-da-inset text-lg text-da-text hover:border-da-cyan"
        aria-label="Pengaturan musik"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Musik"
      >
        <span aria-hidden>{isMuted ? '🔇' : '🔊'}</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Pengaturan musik" className="da-pop-in absolute right-0 top-12 z-40 flex w-64 flex-col gap-3 rounded-[14px] border-3 border-da-ink bg-da-panel p-3 shadow-pop">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-da-dim">Musik latar</span>
          {muteButton}
          <VolumeSlider value={vol} disabled={isMuted} />
        </div>
      )}
    </div>
  );
}
