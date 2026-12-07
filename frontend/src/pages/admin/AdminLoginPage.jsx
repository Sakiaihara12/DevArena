import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArenaBackground, Button, Tag } from '../../components/ui';
import { COLORS } from '../../components/ui/theme';
import { adminRequest, adminToken, inputClass } from './adminKit';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (adminToken.get()) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = await adminRequest('/admin/login', { method: 'POST', token: null, body: { email: email.trim(), password, device_name: 'DevArena Admin' } });
      adminToken.set(payload.data.token, payload.data.admin);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.status === 429 ? 'Terlalu banyak percobaan. Tunggu 1 menit.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ArenaBackground>
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <form onSubmit={submit} className="da-pop-in flex w-full max-w-[420px] flex-col gap-5 rounded-[20px] border-3 border-da-ink bg-da-panel p-7 shadow-pop-lg">
          <div>
            <p className="font-display text-[30px] font-extrabold leading-tight">DEV<span className="text-da-cyan">ARENA</span></p>
            <Tag color={COLORS.yellow} className="text-[10px]">ADMIN PANEL</Tag>
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold">Masuk sebagai admin</h1>
            <p className="font-body text-sm text-da-muted">Kelola kartu dan bank soal trivia.</p>
          </div>
          <label>
            <span className="mb-2 block font-body text-sm font-bold">Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="admin@devarena.test" autoComplete="username" required />
          </label>
          <label>
            <span className="mb-2 block font-body text-sm font-bold">Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder="••••••••" autoComplete="current-password" required />
          </label>
          {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink bg-[#3a1b2c] px-3 py-2 text-sm">{error}</p>}
          <Button type="submit" variant="cta" size="lg" className="text-lg" disabled={busy}>{busy ? 'Memeriksa...' : 'Masuk →'}</Button>
          <a href="/" className="text-center font-body text-sm text-da-muted hover:text-da-cyan">← kembali ke game</a>
        </form>
      </main>
    </ArenaBackground>
  );
}
