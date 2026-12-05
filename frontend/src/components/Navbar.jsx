import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';

export default function Navbar() {
  const { user, logout } = useGame();
  const navigate = useNavigate();

  const navItems = [
    { to: '/dashboard', label: 'DASHBOARD' },
    { to: '/gacha', label: 'GACHA' },
    { to: '/inventory', label: 'INVENTORY' },
    { to: '/deck', label: 'DECK' },
    { to: '/lobby', label: 'ARENA LOBBY' },
    { to: '/history', label: 'RIWAYAT' },
    { to: '/leaderboard', label: 'LEADERBOARD' },
  ];

  return (
    <header className="w-full bg-[#0B0F1A] border-b border-[#1B2234] px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-6">
        <button
          onClick={() => navigate('/dashboard')}
          className="text-lg font-black tracking-wider uppercase cursor-pointer"
          style={{ fontFamily: "'Orbitron', sans-serif" }}
        >
          <span className="text-white">DEV</span>
          <span className="text-[#00F0FF]">ARENA</span>
        </button>

        <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-1.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
                  isActive
                    ? 'bg-[#00F0FF] text-[#05070E]'
                    : 'text-[#94A3B8] hover:text-[#00F0FF] hover:bg-[#131929]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-4 text-xs">
        <span className="px-2.5 py-1 bg-[#131929] border border-[#232C42] text-[#00F0FF] font-bold">
          {user.bits} BITS
        </span>
        <span className="text-[#94A3B8] hidden sm:inline">{user.username}</span>
        <button
          onClick={async () => { await logout(); navigate('/', { replace: true }); }}
          className="text-[#FF6B6B] hover:underline uppercase text-[11px] cursor-pointer"
        >
          LOGOUT
        </button>
      </div>
    </header>
  );
}