import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, register, user, ready } = useGame();
  const [activeTab, setActiveTab] = useState('login');
  const [formData, setFormData] = useState({ username: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const techBadges = [
    { label: 'HTML', bg: 'bg-[#E67E22]' },
    { label: 'CSS', bg: 'bg-[#5B9CF6]' },
    { label: 'JS', bg: 'bg-[#F7DF1E]' },
    { label: 'REACT', bg: 'bg-[#00F0FF]' },
    { label: 'LARAVEL', bg: 'bg-[#FF6B6B]' },
    { label: 'SQL', bg: 'bg-[#2ECC71]' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (activeTab === 'register') {
        await register({ name: formData.username.trim(), email: formData.email.trim(), password: formData.password });
      } else {
        await login({ email: formData.email.trim(), password: formData.password });
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const firstValidation = Object.values(err.errors || {}).flat()[0];
      setError(firstValidation || err.message || 'Tidak dapat menghubungi server.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (ready && user) navigate('/dashboard', { replace: true });
  }, [ready, user, navigate]);

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#070910] text-white">
      <div className="flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-16 lg:py-12 border-b lg:border-b-0 lg:border-r border-[#161B28]">
        <div className="text-[11px] sm:text-xs tracking-[0.2em] text-[#00F0FF] uppercase font-medium">
          // SYSTEM ONLINE &nbsp;&bull;&nbsp; v0.1 MVP
        </div>

        <div className="my-16 lg:my-0">
          <h1
            className="text-5xl sm:text-6xl xl:text-[68px] font-black tracking-wider leading-[1.05] uppercase"
            style={{ fontFamily: "'Orbitron', sans-serif" }}
          >
            <span className="block text-[#E2E8F0]">DEV</span>
            <span className="block text-[#00F0FF]">ARENA</span>
          </h1>
          <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#CBD5E1] max-w-md font-sans">
            Kumpulkan kartu. Susun deck. Jawab trivia fullstack untuk serangan kritikal &times;1.2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {techBadges.map((b) => (
            <span key={b.label} className={`${b.bg} text-[#070910] text-[11px] font-bold tracking-wider px-2.5 py-1 uppercase`}>
              {b.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12 sm:px-12 bg-[#080B13]">
        <div className="w-full max-w-[400px] bg-[#0B0F1A] border border-[#1B2234] p-7 sm:p-9">
          <div className="grid grid-cols-2 border-b border-[#1E2638] mb-7">
            {['login', 'register'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`pb-3 text-xs font-semibold tracking-[0.2em] uppercase cursor-pointer ${
                  activeTab === tab
                    ? 'text-[#00F0FF] border-b-2 border-[#00F0FF] -mb-[1px]'
                    : 'text-[#64748B] hover:text-[#94A3B8]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {activeTab === 'register' && (
              <div>
                <label className="block text-[11px] font-semibold tracking-[0.18em] text-[#64748B] uppercase mb-2">
                  USERNAME
                </label>
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="dev_player01"
                  className="w-full bg-transparent border-b border-[#232C42] focus:border-[#00F0FF] py-2 text-sm text-[#E2E8F0] outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold tracking-[0.18em] text-[#64748B] uppercase mb-2">
                EMAIL
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="kamu@email.com"
                className="w-full bg-transparent border-b border-[#232C42] focus:border-[#00F0FF] py-2 text-sm text-[#E2E8F0] outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold tracking-[0.18em] text-[#64748B] uppercase mb-2">
                PASSWORD
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="•••••••••"
                className="w-full bg-transparent border-b border-[#232C42] focus:border-[#00F0FF] py-2 text-sm text-[#E2E8F0] outline-none tracking-widest"
              />
            </div>

            {error && <p role="alert" className="text-sm text-[#FF6B6B]">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#00F0FF] hover:bg-[#33F3FF] text-[#05070E] font-bold text-xs tracking-[0.2em] uppercase py-3.5 cursor-pointer disabled:opacity-50 disabled:cursor-wait"
            >
              {busy ? 'MENGHUBUNGKAN...' : activeTab === 'login' ? 'MASUK ARENA' : 'DAFTAR ARENA'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#64748B] font-sans">
            {activeTab === 'login' ? (
              <>
                Belum punya akun?{' '}
                <button type="button" onClick={() => setActiveTab('register')} className="text-[#94A3B8] hover:text-[#00F0FF] cursor-pointer">
                  Pilih tab Register.
                </button>
              </>
            ) : (
              <>
                Sudah punya akun?{' '}
                <button type="button" onClick={() => setActiveTab('login')} className="text-[#94A3B8] hover:text-[#00F0FF] cursor-pointer">
                  Pilih tab Login.
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}