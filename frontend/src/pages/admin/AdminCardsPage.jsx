import React, { useState } from 'react';
import { Button, GameCard, Panel, Tag } from '../../components/ui';
import { COLORS, RARITY, cardGlyph, effectInfo } from '../../components/ui/theme';
import {
  AdminTitle, ConfirmDialog, FieldLabel, FilterChip, Modal, Pagination, RowButtons,
  SearchBox, Segmented, adminRequest, inputClass, timeAgo, useAdminList,
} from './adminKit';

// Kelola Kartu: daftar + cari/filter, tambah/edit lewat modal dengan preview langsung, hapus.

const COST_BY_RARITY = { 3: 1, 4: 2, 5: 3 }; // sama dengan backend/config/game.php
const EMPTY = { name: '', rarity: 3, effect_type: 'damage', attack: 10, description: '' };

const RARITY_OPTIONS = [
  { value: 3, label: '3★ Common', color: RARITY[3].color },
  { value: 4, label: '4★ Epic', color: RARITY[4].color },
  { value: 5, label: '5★ Legendary', color: RARITY[5].color },
];
const EFFECT_OPTIONS = [
  { value: 'damage', label: 'DMG', color: COLORS.pink },
  { value: 'shield', label: 'SHIELD', color: COLORS.cyan },
  { value: 'heal', label: 'HEAL', color: COLORS.green },
];

function CardForm({ initial, onClose, onSaved }) {
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState(() => (editing ? { ...EMPTY, ...initial, description: initial.description || '' } : EMPTY));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const cost = editing && form.rarity === initial.rarity ? initial.cost : COST_BY_RARITY[form.rarity];
  const preview = { name: form.name || 'Nama kartu', rarity: form.rarity, cost, effect_type: form.effect_type, attack: Number(form.attack) || 0, level: 1 };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError('');
    const body = {
      name: form.name.trim(),
      rarity: form.rarity,
      effect_type: form.effect_type,
      attack: Number(form.attack),
      cost,
      description: form.description.trim() || null,
    };
    try {
      await adminRequest(editing ? `/admin/cards/${initial.id}` : '/admin/cards', { method: editing ? 'PUT' : 'POST', body });
      onSaved(editing ? 'Kartu diperbarui.' : 'Kartu ditambahkan.');
    } catch (err) {
      setErrors(err.errors || {});
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? 'Edit kartu' : 'Tambah kartu'} eyebrow="cards · form" onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
        <div className="flex flex-col gap-4">
          <label>
            <FieldLabel>Nama kartu</FieldLabel>
            <input className={inputClass} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Zero Day" maxLength={100} required />
            {errors.name && <p className="mt-1 text-xs text-da-pink">{errors.name[0]}</p>}
          </label>
          <div>
            <FieldLabel>Rarity</FieldLabel>
            <Segmented label="Rarity" options={RARITY_OPTIONS} value={form.rarity} onChange={(v) => set('rarity', v)} />
          </div>
          <div>
            <FieldLabel>Tipe efek</FieldLabel>
            <Segmented label="Tipe efek" options={EFFECT_OPTIONS} value={form.effect_type} onChange={(v) => set('effect_type', v)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label>
              <FieldLabel>Nilai efek</FieldLabel>
              <input className={`${inputClass} font-mono`} type="number" min={0} max={100000} value={form.attack} onChange={(e) => set('attack', e.target.value)} required />
              {errors.attack && <p className="mt-1 text-xs text-da-pink">{errors.attack[0]}</p>}
            </label>
            <div>
              <FieldLabel hint="otomatis dari rarity">Biaya RAM</FieldLabel>
              <div className={`${inputClass} bg-da-panel-2 font-mono text-da-muted`}>{cost} RAM</div>
            </div>
          </div>
          <label>
            <FieldLabel hint="opsional">Deskripsi</FieldLabel>
            <textarea className={`${inputClass} min-h-[80px] resize-y`} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Eksploit celah yang belum ditambal..." />
          </label>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-3 rounded-[16px] border-2 border-da-line bg-da-inset p-4">
            <span className="font-body text-sm font-bold text-da-muted">Preview langsung</span>
            <GameCard card={preview} size="sm" />
            <span className="text-center font-body text-xs text-da-dim">Tampilan kartu ikut berubah saat form diisi.</span>
          </div>
          {error && !Object.keys(errors).length && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}
          <div className="mt-auto flex justify-end gap-3">
            <Button variant="ghost" onClick={onClose} disabled={busy}>Batal</Button>
            <Button type="submit" variant="cta" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan kartu'}</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminCardsPage() {
  const [search, setSearch] = useState('');
  const [rarity, setRarity] = useState('');
  const [effect, setEffect] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // {} = tambah, {id..} = edit
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [toast, setToast] = useState('');

  const { rows, meta, loading, error, reload } = useAdminList('/admin/cards', { search, rarity, effect_type: effect, page, per_page: 10 });

  const notify = (text) => { setToast(text); setTimeout(() => setToast(''), 2500); };
  const resetPage = (fn) => (v) => { fn(v); setPage(1); };

  const confirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await adminRequest(`/admin/cards/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      notify('Kartu dihapus.');
      reload();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <AdminTitle crumb="kartu" title="Kelola Kartu" action={<Button variant="cta" onClick={() => setEditing({})}>+ Tambah kartu</Button>} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={resetPage(setSearch)} placeholder="cari nama kartu..." />
        <FilterChip active={!rarity && !effect} onClick={() => { setRarity(''); setEffect(''); setPage(1); }}>Semua</FilterChip>
        {[5, 4, 3].map((r) => <FilterChip key={r} active={rarity === r} onClick={() => resetPage(setRarity)(rarity === r ? '' : r)}>{r}★</FilterChip>)}
        {EFFECT_OPTIONS.map((o) => <FilterChip key={o.value} active={effect === o.value} onClick={() => resetPage(setEffect)(effect === o.value ? '' : o.value)}>{o.label}</FilterChip>)}
      </div>

      {toast && <p role="status" className="da-pop-in mb-4 rounded-[10px] border-2 border-da-green px-3 py-2 text-sm text-da-green">{toast}</p>}
      {error && <p role="alert" className="mb-4 rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

      <Panel flat className="overflow-x-auto rounded-[18px] p-4">
        <table className="w-full min-w-[760px] border-separate border-spacing-y-1.5 text-left">
          <thead>
            <tr className="font-mono text-[10px] uppercase tracking-[0.08em] text-da-dim">
              <th className="px-3 py-2 font-bold">Kartu</th><th className="px-3 font-bold">Rarity</th><th className="px-3 font-bold">Tipe</th>
              <th className="px-3 font-bold">Nilai</th><th className="px-3 font-bold">Biaya RAM</th><th className="px-3 font-bold">Diubah</th><th className="px-3 font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && (
              <tr><td colSpan={7} className="py-10 text-center font-body text-sm text-da-dim">Tidak ada kartu.</td></tr>
            )}
            {rows.map((card, i) => {
              const color = RARITY[card.rarity]?.color;
              return (
                <tr key={card.id} className={i % 2 === 0 ? 'bg-da-inset' : 'bg-da-panel-2/40'}>
                  <td className="rounded-l-[10px] px-3 py-2">
                    <span className="flex items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-[7px] border-2 font-mono text-[10px] font-bold" style={{ borderColor: color, color, background: `${color}22` }}>
                        {cardGlyph(card.name)}
                      </span>
                      <span className="font-body text-sm font-bold">{card.name}</span>
                    </span>
                  </td>
                  <td className="px-3"><Tag color={color} outlined className="text-[10px]">{card.rarity}★</Tag></td>
                  <td className="px-3"><Tag color={effectInfo(card.effect_type).color} className="text-[10px]">{effectInfo(card.effect_type).short}</Tag></td>
                  <td className="px-3 font-mono text-sm font-bold">{card.attack}</td>
                  <td className="px-3 font-mono text-sm font-bold text-da-cyan">{card.cost} RAM</td>
                  <td className="px-3 font-mono text-xs text-da-dim">{timeAgo(card.updated_at)}</td>
                  <td className="rounded-r-[10px] px-3"><RowButtons onEdit={() => setEditing(card)} onDelete={() => { setDeleteError(''); setDeleting(card); }} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination meta={meta} onPage={setPage} noun="kartu" />
      </Panel>

      {editing && (
        <CardForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); notify(msg); reload(); }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Hapus kartu?"
          message={<>Kartu <b className="text-da-text">{deleting.name}</b> akan dihapus permanen. Kartu yang sudah dimiliki pemain tidak bisa dihapus.</>}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </>
  );
}
