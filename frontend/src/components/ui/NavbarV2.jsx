import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useGame } from '../../context/GameContext';
import { COLORS, initials } from './theme';
import { AdminBadge, isAdminPlayer } from './index';
import { DailyButton, DailyModal } from '../DailyRewards';
import { InboxButton, InboxModal } from '../Inbox';
import { SoundToggle } from '../BackgroundMusic';

// Navbar UI v2 (Figma "Navbar" di halaman v2). Dipakai semua halaman pemain yang sudah v2.
const NAV_ITEMS = [
  { to: '/dashboard', label: 'Home' },
  { to: '/gacha', label: 'Gacha' },
  { to: '/inventory', label: 'Inventory' },
  { to: '/deck', label: 'Deck' },
  { to: '/lobby', label: 'Battle' },
  { to: '/history', label: 'Riwayat' },
  { to: '/leaderboard', label: 'Peringkat' },
];

const navClass = ({ isActive }) =>
  [
    'rounded-[10px] px-4 py-[7px] font-display text-base font-bold whitespace-nowrap transition-colors',
    isActive
      ? 'border-2 border-da-ink bg-da-cyan text-da-ink shadow-pop-sm'
      : 'border-2 border-transparent text-da-muted hover:bg-da-inset hover:text-da-text',
  ].join(' ');

function Coin({ color }) {
  return (
    <span
      className="inline-block size-[18px] shrink-0 rounded-full border-2 border-da-ink"
      style={{ background: `radial-gradient(circle at 35% 35%, #fff8 0 18%, ${color} 20%)` }}
      aria-hidden
    />
  );
}

export default function NavbarV2() {
  const { user, logout } = useGame();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const close = (e) => { if (!accountRef.current?.contains(e.target)) setAccountOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [accountOpen]);

  const gold = Number(user?.gold ?? user?.bits ?? 0).toLocaleString('id-ID');
  const name = user?.name || user?.username || 'Player';

  const onLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="relative z-30 border-b-3 border-da-ink bg-da-panel font-body text-da-text">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-[72px] sm:gap-4 sm:px-4 lg:px-8">
        <div className="flex min-w-0 items-center gap-9">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="shrink-0 cursor-pointer font-display text-[22px] font-extrabold leading-none sm:text-[28px]"
            style={{ textShadow: `0 3px 0 ${COLORS.ink}` }}
          >
            DEV<span className="text-da-cyan">ARENA</span>
          </button>
          <nav className="hidden items-center gap-1.5 lg:flex" aria-label="Menu utama">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>{item.label}</NavLink>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {/* AdminBadge memakai Tag (inline-flex), jadi disembunyikan lewat pembungkus supaya `hidden` tidak kalah urutan CSS */}
          {isAdminPlayer(user) && <span className="hidden sm:inline-flex"><AdminBadge /></span>}
          {/* di layar kecil tombol musik pindah ke menu ≡ supaya logo tidak tertutup */}
          <span className="hidden sm:flex"><SoundToggle /></span>
          <InboxButton />
          <DailyButton />
          <span className="hidden items-center gap-2 rounded-full border-2 border-da-line bg-da-inset py-[5px] pl-2 pr-3.5 sm:flex" title="Gold">
            <Coin color={COLORS.yellow} />
            <span className="font-mono text-sm font-bold">{gold}</span>
          </span>

          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="flex size-10 cursor-pointer items-center justify-center overflow-hidden rounded-[12px] border-2 border-da-ink bg-da-pink font-display text-base font-extrabold text-da-ink shadow-pop-sm"
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              aria-label="Menu akun"
            >
              {user?.avatar_url ? <img src={user.avatar_url} alt="" className="size-full object-cover" /> : initials(name)}
            </button>
            {accountOpen && (
              <div role="menu" className="da-pop-in absolute right-0 top-12 w-56 rounded-[14px] border-3 border-da-ink bg-da-panel p-2 shadow-pop">
                <div className="border-b-2 border-da-line px-3 pb-2 pt-1">
                  <p className="flex items-center gap-2 font-display text-base font-extrabold">
                    <span className="truncate">{name}</span>
                    {isAdminPlayer(user) && <AdminBadge />}
                  </p>
                  <p className="font-mono text-xs text-da-muted sm:hidden">{gold} gold</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setAccountOpen(false); navigate('/profile'); }}
                  className="mt-1 w-full cursor-pointer rounded-[10px] px-3 py-2 text-left font-body text-sm font-bold text-da-text hover:bg-da-inset"
                >
                  Profil saya
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={onLogout}
                  className="mt-1 w-full cursor-pointer rounded-[10px] px-3 py-2 text-left font-body text-sm font-bold text-da-pink hover:bg-da-inset"
                >
                  Keluar
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex size-10 cursor-pointer items-center justify-center rounded-[12px] border-2 border-da-line bg-da-inset font-mono text-lg font-bold text-da-text lg:hidden"
            aria-expanded={menuOpen}
            aria-label="Buka menu"
          >
            {menuOpen ? '×' : '≡'}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="grid grid-cols-2 gap-1.5 border-t-2 border-da-line px-3 py-3 text-center sm:grid-cols-4 sm:px-4 lg:hidden" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass} onClick={() => setMenuOpen(false)}>{item.label}</NavLink>
          ))}
          <SoundToggle withLabel className="col-span-2 sm:hidden" />
        </nav>
      )}
      <DailyModal />
      <InboxModal />
    </header>
  );
}