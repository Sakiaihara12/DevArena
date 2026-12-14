import React, { useState } from 'react';
import { Button, Tag } from '../../components/ui';
import { COLORS } from '../../components/ui/theme';
import { FieldLabel, Segmented, adminRequest, inputClass } from './adminKit';

// Form kirim pesan / hadiah koin ke inbox pemain.
// - recipients diisi  → kirim ke pemain-pemain itu (dari menu Pemain)
// - recipients kosong → admin memilih target: Top N leaderboard atau semua pemain (menu Inbox)

export const BOT_EMAIL = 'bot@devarena.local';
const MAX_GOLD = 10000;
const GOLD_PRESETS = [100, 500, 1000, 5000];
const TOP_PRESETS = [3, 5, 10];

function FieldError({ errors, name }) {
  const message = errors?.[name]?.[0] || errors?.[`${name}.0`]?.[0];
  return message ? <span className="mt-1 block font-body text-xs text-da-pink">{message}</span> : null;
}

export default function SendMessageForm({ recipients = [], onSent, onCancel }) {
  const fixed = recipients.length > 0;
  const [target, setTarget] = useState('top');
  const [top, setTop] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [gold, setGold] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const goldValue = Number(gold) || 0;
  const targetText = fixed
    ? (recipients.length === 1 ? recipients[0].name : `${recipients.length} pemain dipilih`)
    : target === 'top' ? `Top ${top || '?'} leaderboard PvP` : 'semua pemain yang terdaftar sekarang';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setErrors({});
    try {
      const payload = await adminRequest('/admin/inbox', {
        method: 'POST',
        body: {
          title: title.trim(),
          body: body.trim() || null,
          gold: goldValue,
          // input datetime-local tidak punya zona waktu → dikirim sebagai ISO supaya server tahu jam WIB-nya
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          target: fixed ? 'players' : target,
          ...(fixed ? { user_ids: recipients.map((r) => r.id) } : {}),
          ...(!fixed && target === 'top' ? { top: Number(top) } : {}),
        },
      });
      onSent?.(payload);
    } catch (err) {
      setErrors(err.errors || {});
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {fixed ? (
        <div>
          <FieldLabel hint={`${recipients.length} pemain`}>Penerima</FieldLabel>
          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
            {recipients.map((r) => <Tag key={r.id} color={COLORS.panel2} textColor={COLORS.text} className="text-xs">{r.name}</Tag>)}
          </div>
          <FieldError errors={errors} name="user_ids" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <FieldLabel>Kirim ke</FieldLabel>
            <Segmented
              label="Target pesan"
              value={target}
              onChange={setTarget}
              options={[{ value: 'top', label: 'Top leaderboard' }, { value: 'all', label: 'Semua pemain' }]}
            />
          </div>
          {target === 'top' && (
            <div>
              <FieldLabel hint="1–100">Jumlah</FieldLabel>
              <div className="flex items-center gap-1.5">
                {TOP_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setTop(n)}
                    className={`h-11 cursor-pointer rounded-[10px] border-2 px-3 font-display text-sm font-bold ${Number(top) === n ? 'border-da-ink bg-da-cyan text-da-ink' : 'border-da-line bg-da-inset text-da-muted hover:border-da-cyan'}`}
                  >
                    {n}
                  </button>
                ))}
                <input type="number" min={1} max={100} value={top} onChange={(e) => setTop(e.target.value)} aria-label="Top berapa" className={`${inputClass} w-20 py-2.5`} />
              </div>
              <FieldError errors={errors} name="top" />
            </div>
          )}
        </div>
      )}

      <label className="block">
        <FieldLabel hint="maks 100 karakter">Judul</FieldLabel>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required placeholder="contoh: Hadiah Top 5 Musim 1" className={inputClass} />
        <FieldError errors={errors} name="title" />
      </label>

      <label className="block">
        <FieldLabel hint="opsional">Isi pesan</FieldLabel>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={3} placeholder="Selamat! Terima kasih sudah main DevArena." className={`${inputClass} resize-y`} />
        <FieldError errors={errors} name="body" />
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <FieldLabel hint={`0 = tanpa hadiah · maks ${MAX_GOLD.toLocaleString('id-ID')}`}>Koin</FieldLabel>
          <input type="number" min={0} max={MAX_GOLD} value={gold} onChange={(e) => setGold(e.target.value)} placeholder="0" aria-label="Jumlah koin" className={inputClass} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {GOLD_PRESETS.map((g) => (
              <button key={g} type="button" onClick={() => setGold(String(g))} className="cursor-pointer rounded-[8px] border-2 border-da-line bg-da-inset px-2.5 py-1 font-mono text-xs font-bold text-da-yellow hover:border-da-yellow">
                {g.toLocaleString('id-ID')}
              </button>
            ))}
          </div>
          <FieldError errors={errors} name="gold" />
        </div>
        <label className="block">
          <FieldLabel hint="opsional · kosong = tanpa batas">Batas klaim</FieldLabel>
          <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={`${inputClass} [color-scheme:dark]`} />
          <FieldError errors={errors} name="expires_at" />
        </label>
      </div>

      <div className="rounded-[12px] border-2 border-dashed border-da-line px-3.5 py-2.5 font-body text-sm text-da-muted">
        Akan dikirim ke <b className="text-da-text">{targetText}</b>
        {goldValue > 0 ? <> berisi <b className="text-da-yellow">{goldValue.toLocaleString('id-ID')} gold</b> per pemain</> : <> sebagai pesan tanpa hadiah</>}.
        <span className="block font-mono text-[11px] text-da-dim">koin masuk setelah pemain menekan Klaim di inbox · akun AI Bot tidak ikut menerima</span>
      </div>

      {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && <Button variant="ghost" onClick={onCancel} disabled={busy}>Batal</Button>}
        <Button type="submit" variant="cta" disabled={busy || !title.trim()}>{busy ? 'Mengirim...' : 'Kirim ✉'}</Button>
      </div>
    </form>
  );
}
