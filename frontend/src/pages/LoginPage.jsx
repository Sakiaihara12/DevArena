import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { ArenaBackground, Button, GameCard, Tag } from '../components/ui';
import { CATEGORY, COLORS } from '../components/ui/theme';

// Halaman Login / Register v2

const SHOWCASE = [
  { inventory_id: 'a', name: 'Phishing', rarity: 3, cost: 1, effect_type: 'damage', attack: 15, level: 1 },
  { inventory_id: 'b', name: 'Firewall', rarity: 4, cost: 2, effect_type: 'shield', attack: 20, level: 1 },
  { inventory_id: 'c', name: 'Root Access', rarity: 5, cost: 3, effect_type: 'damage', attack: 40, level: 1 },
];

const CATEGORY_SHORT = { HTML: 'HTML', CSS: 'CSS', JavaScript: 'JS', React: 'REACT', Laravel: 'LARAVEL', SQL: 'SQL' };

function Field({ label, prefix, children }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-body text-sm font-bold text-da-text">{label}</span>
      <span className="flex items-center gap-2.5 rounded-[12px] border-2 border-da-line bg-da-inset px-3 focus-within:border-da-cyan">
        <span className="font-mono text-sm font-bold text-da-cyan" aria-hidden>{prefix}</span>
        {children}
      </span>
    </label>
  );
}

const inputClass = 'h-12 min-w-0 flex-1 bg-transparent font-mono text-sm text-da-text outline-none placeholder:text-da-faint';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, register, user, ready } = useGame();
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // ===== Easter egg: jalan rahasia ke login admin =====
  // 1) klik judul "DEV ARENA" 5 kali dalam 3 detik, atau
  // 2) ketik "sudo" di halaman ini (saat tidak sedang mengetik di form).
  const [secret, setSecret] = useState(0);      // jumlah klik judul
  const [granted, setGranted] = useState(false); // efek "akses diterima"
  const clickTimer = useRef(null);
  const typed = useRef('');

  const openAdmin = () => {
    if (granted) return;
    setGranted(true);
    setTimeout(() => navigate('/admin/login'), 900);
  };

  const onTitleClick = () => {
    clearTimeout(clickTimer.current);
    const next = secret + 1;
    setSecret(next);
    if (next >= 5) { setSecret(0); openAdmin(); return; }
    clickTimer.current = setTimeout(() => setSecret(0), 3000);
  };

  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.key.length !== 1) return;
      typed.current = (typed.current + e.key.toLowerCase()).slice(-4);
      if (typed.current === 'sudo') openAdmin();
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(clickTimer.current); };
  });

  useEffect(() => {
    if (ready && user) navigate('/dashboard', { replace: true });
  }, [ready, user, navigate]);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const switchTab = (next) => {
    setTab(next);
    setError('');
    setFieldErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFieldErrors({});
    try {
      if (tab === 'register') {
        await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      } else {
        await login({ email: form.email.trim(), password: form.password });
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.status === 429 ? 'Terlalu banyak percobaan. Tunggu 1 menit lalu coba lagi.' : err.message || 'Gagal terhubung ke server.');
      setFieldErrors(err.errors || {});
    } finally {
      setBusy(false);
    }
  };

  const isRegister = tab === 'register';

  return (
    <ArenaBackground>
      <main className="mx-auto grid grid-cols-1 min-h-screen max-w-[1440px] items-center gap-10 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_460px] lg:px-16">
        {/* ===== Kiri: judul & kartu ===== */}
        <section className="relative flex flex-col gap-8">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border-2 border-da-line bg-da-panel px-3 py-1 font-mono text-xs text-da-muted">
            <span className="size-2 rounded-full bg-da-green" aria-hidden /> server online · season 1
          </span>

          <div className="flex flex-col gap-10 xl:flex-row xl:items-center xl:gap-6">
            <div className="flex flex-col gap-4">
              <span className="-rotate-2 self-start"><Tag color={COLORS.yellow} outlined className="text-xs">{'</>'} CARD BATTLE + TRIVIA</Tag></span>
              <h1
                className={`cursor-default select-none font-display font-extrabold leading-[0.85] transition-transform duration-100 ${secret >= 3 ? 'scale-[1.02]' : ''}`}
                style={{
                  textShadow: secret >= 3
                    ? `3px 0 0 ${COLORS.pink}, -3px 0 0 ${COLORS.cyan}, 0 7px 0 ${COLORS.ink}`
                    : `0 7px 0 ${COLORS.ink}`,
                }}
                onClick={onTitleClick}
              >
                <span className="block text-[clamp(64px,22vw,88px)] text-da-text sm:text-[110px]">DEV</span>
                <span className="block text-[clamp(64px,22vw,88px)] text-da-cyan sm:text-[110px]">ARENA</span>
              </h1>
              <p className="max-w-[420px] font-body text-lg text-da-muted">
                Kumpulkan kartu, susun deck, lalu jawab trivia fullstack buat serangan kritikal ×1.2!
              </p>
            </div>

            <div className="relative hidden h-[270px] w-[380px] shrink-0 sm:block" aria-hidden>
              <div className="absolute left-0 top-8 -rotate-[8deg]"><GameCard card={SHOWCASE[0]} size="xs" style={{ fontSize: 8.5 }} /></div>
              <div className="absolute right-0 top-8 rotate-[8deg]"><GameCard card={SHOWCASE[2]} size="xs" style={{ fontSize: 8.5 }} /></div>
              <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2"><GameCard card={SHOWCASE[1]} size="xs" style={{ fontSize: 9 }} /></div>
            </div>
          </div>

          <pre className="pointer-events-none hidden font-mono text-sm leading-6 text-da-line lg:block" aria-hidden>
{`function attack(card, answer) {
  if (answer === correct)
    return card.dmg * 1.2;
  return card.dmg;
}`}
          </pre>

          <div className="flex flex-col gap-2">
            <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-da-dim">MATERI TRIVIA</span>
            <div className="flex flex-wrap gap-2">
              {Object.keys(CATEGORY).map((c) => (
                <span key={c} className="rounded-full border-2 border-da-ink px-3 py-1 font-mono text-xs font-bold text-da-ink shadow-pop-sm" style={{ background: CATEGORY[c] }}>
                  {CATEGORY_SHORT[c]}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ===== Kanan: form ===== */}
        <section className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-[18px] border-3 border-da-ink bg-da-panel shadow-pop-lg">
            <div className="flex items-center gap-2 border-b-2 border-da-ink bg-da-panel-2 px-4 py-2.5" aria-hidden>
              <span className="size-3 rounded-full bg-[#ff5f57]" /><span className="size-3 rounded-full bg-[#febc2e]" /><span className="size-3 rounded-full bg-[#28c840]" />
              <span className="ml-2 font-mono text-xs text-da-muted">auth / {isRegister ? 'register' : 'login'}.jsx</span>
            </div>

            <form onSubmit={submit} className="flex flex-col gap-5 p-6 sm:p-8" noValidate>
              <div>
                <h2 className="font-display text-3xl font-extrabold text-da-text">{isRegister ? 'Gabung arena!' : 'Halo lagi, Dev!'}</h2>
                <p className="font-body text-sm text-da-muted">{isRegister ? 'Daftar dan dapatkan 15 kartu starter gratis.' : 'Login dulu buat lanjut ke arena.'}</p>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-[12px] border-2 border-da-line bg-da-inset p-1" role="tablist">
                {[['login', 'Login'], ['register', 'Register']].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => switchTab(key)}
                    className={`cursor-pointer rounded-[9px] py-2.5 font-display text-base font-bold transition-colors ${tab === key ? 'bg-da-cyan text-da-ink' : 'text-da-muted hover:text-da-text'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {isRegister && (
                <Field label="Nama pemain" prefix="#">
                  <input className={inputClass} value={form.name} onChange={update('name')} placeholder="NeoCoder" autoComplete="nickname" required />
                </Field>
              )}
              {fieldErrors.name && <p className="-mt-3 text-xs text-da-pink">{fieldErrors.name[0]}</p>}

              <Field label="Email" prefix="@">
                <input className={inputClass} type="email" value={form.email} onChange={update('email')} placeholder="kamu@email.com" autoComplete="email" required />
              </Field>
              {fieldErrors.email && <p className="-mt-3 text-xs text-da-pink">{fieldErrors.email[0]}</p>}

              <Field label="Password" prefix="*">
                <input
                  className={inputClass}
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={update('password')}
                  placeholder="••••••••"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  minLength={isRegister ? 8 : undefined}
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="cursor-pointer font-mono text-[11px] text-da-muted hover:text-da-cyan">
                  {showPassword ? 'sembunyikan' : 'tampilkan'}
                </button>
              </Field>
              {fieldErrors.password && <p className="-mt-3 text-xs text-da-pink">{fieldErrors.password[0]}</p>}

              {error && !Object.keys(fieldErrors).length && (
                <p role="alert" className="rounded-[10px] border-2 border-da-pink bg-[#3a1b2c] px-3 py-2 font-body text-sm text-da-text">{error}</p>
              )}

              <Button type="submit" variant="cta" size="lg" disabled={busy} className="w-full text-lg tracking-wide">
                {busy ? 'Menghubungkan...' : isRegister ? 'DAFTAR & MASUK →' : 'MASUK ARENA →'}
              </Button>

              <p className="text-center font-body text-sm text-da-muted">
                {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
                <button type="button" onClick={() => switchTab(isRegister ? 'login' : 'register')} className="cursor-pointer font-bold text-da-cyan hover:underline">
                  {isRegister ? 'Login di sini' : 'Daftar di sini'}
                </button>
              </p>
            </form>
          </div>
          <p className="w-fit max-w-full rounded-[10px] border-2 border-dashed border-da-line px-3 py-1.5 font-mono text-xs text-da-muted">
            <span className="text-da-yellow">&gt; tip:</span> jawab trivia dengan benar = damage ×1.2
          </p>
        </section>
      </main>

      {granted && (
        <div className="da-pop-in fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-[12px] border-3 border-da-ink bg-da-inset px-5 py-3 font-mono text-sm text-da-green shadow-pop" role="status">
          &gt; sudo access granted. membuka panel admin...
        </div>
      )}
    </ArenaBackground>
  );
}