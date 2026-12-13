import React, { useEffect, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';

// Musik latar: satu lagu untuk halaman pemain (dashboard, gacha, lobby, dst.)
// dan satu lagu untuk halaman battle. Login dan admin tanpa musik.
const TRACKS = {
  lobby: '/audio/lobby.mp3',
  battle: '/audio/battle.mp3',
};
const PLAYER_PATHS = ['/dashboard', '/gacha', '/inventory', '/deck', '/lobby', '/history', '/leaderboard', '/profile'];
const VOLUME = 0.35;
const FADE_MS = 600;
const STORAGE_KEY = 'devarena:music-muted';

function trackFor(pathname) {
  if (pathname === '/battle') return 'battle';
  if (PLAYER_PATHS.includes(pathname)) return 'lobby';
  return null;
}

function readMuted() {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

let muted = readMuted();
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
      if (current === name && !muted) fadeTo(name, VOLUME);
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

const musicStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => muted,
  toggle() {
    muted = !muted;
    try { localStorage.setItem(STORAGE_KEY, muted ? '1' : '0'); } catch { /* storage penuh/diblokir */ }
    if (muted) {
      if (current) stop(current);
    } else {
      play();
    }
    listeners.forEach((fn) => fn());
  },
};

// Dipasang sekali di dalam <BrowserRouter>; memilih lagu dari URL.
export function BackgroundMusic() {
  const { pathname } = useLocation();
  useEffect(() => { setTrack(trackFor(pathname)); }, [pathname]);
  return null;
}

// withLabel: versi lebar dengan teks, dipakai di menu mobile navbar
export function SoundToggle({ className = '', withLabel = false }) {
  const isMuted = useSyncExternalStore(musicStore.subscribe, musicStore.get);
  const shape = withLabel ? 'h-10 gap-2 px-4 font-display text-base font-bold' : 'size-10 text-lg';
  return (
    <button
      type="button"
      onClick={musicStore.toggle}
      className={`flex shrink-0 cursor-pointer items-center justify-center rounded-[12px] border-2 border-da-line bg-da-inset text-da-text hover:border-da-cyan ${shape} ${className}`}
      aria-label={isMuted ? 'Nyalakan musik' : 'Matikan musik'}
      aria-pressed={!isMuted}
      title={isMuted ? 'Nyalakan musik' : 'Matikan musik'}
    >
      <span aria-hidden>{isMuted ? '🔇' : '🔊'}</span>
      {withLabel && <span>{isMuted ? 'Musik mati' : 'Musik nyala'}</span>}
    </button>
  );
}
