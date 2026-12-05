import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Panel, Tag } from '../../components/ui';
import { CATEGORY, COLORS } from '../../components/ui/theme';
import {
  AdminTitle, ConfirmDialog, FieldLabel, FilterChip, Modal, Pagination, RowButtons,
  SearchBox, Segmented, adminRequest, inputClass, timeAgo, useAdminList,
} from './adminKit';

// Bank Soal: daftar + cari/filter kategori, tambah/edit soal lewat modal, hapus.

const CATEGORIES = Object.keys(CATEGORY); // HTML, CSS, JavaScript, React, Laravel, SQL
const SHORT = { JavaScript: 'JS' };
const LETTERS = ['A', 'B', 'C', 'D'];
const EMPTY = { category: 'JavaScript', question_text: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'A' };

function CategoryChip({ category }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[7px] border-2 border-da-line bg-da-panel-2 px-2 py-0.5 font-mono text-[11px] font-bold">
      <span className="size-2 rounded-full" style={{ background: CATEGORY[category] }} aria-hidden />{SHORT[category] || category}
    </span>
  );
}

function QuestionForm({ initial, onClose, onSaved }) {
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState(() => (editing ? { ...EMPTY, ...initial } : EMPTY));
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError('');
    const body = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, typeof form[k] === 'string' ? form[k].trim() : form[k]]));
    try {
      await adminRequest(editing ? `/admin/questions/${initial.id}` : '/admin/questions', { method: editing ? 'PUT' : 'POST', body });
      onSaved(editing ? 'Soal diperbarui.' : 'Soal ditambahkan.');
    } catch (err) {
      setErrors(err.errors || {});
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? `Edit soal #${initial.id}` : 'Tambah soal'} eyebrow="questions · form" onClose={onClose} width={640}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <FieldLabel>Kategori</FieldLabel>
          <Segmented label="Kategori" value={form.category} onChange={(v) => set('category', v)}
            options={CATEGORIES.map((c) => ({ value: c, label: SHORT[c] || c, color: CATEGORY[c] }))} />
        </div>
        <label>
          <FieldLabel>Pertanyaan</FieldLabel>
          <textarea className={`${inputClass} min-h-[70px] resize-y`} value={form.question_text} onChange={(e) => set('question_text', e.target.value)} placeholder="Apa output dari console.log(typeof null)?" required />
          {errors.question_text && <p className="mt-1 text-xs text-da-pink">{errors.question_text[0]}</p>}
        </label>

        <div>
          <FieldLabel hint="klik bulatan untuk menandai kunci">Pilihan jawaban</FieldLabel>
          <div className="flex flex-col gap-2.5">
            {LETTERS.map((letter) => {
              const key = `option_${letter.toLowerCase()}`;
              const isKey = form.correct_answer === letter;
              return (
                <div key={letter} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => set('correct_answer', letter)}
                    className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full border-2"
                    style={{ borderColor: isKey ? COLORS.green : COLORS.line }}
                    aria-label={`Jadikan ${letter} kunci jawaban`}
                    aria-pressed={isKey}
                  >
                    {isKey && <span className="size-2.5 rounded-full bg-da-green" />}
                  </button>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-[7px] font-display text-sm font-extrabold" style={{ background: isKey ? COLORS.green : COLORS.panel2, color: isKey ? COLORS.ink : COLORS.muted }}>
                    {letter}
                  </span>
                  <input
                    className={`${inputClass} font-mono`}
                    style={isKey ? { borderColor: COLORS.green } : undefined}
                    value={form[key]}
                    onChange={(e) => set(key, e.target.value)}
                    maxLength={255}
                    required
                    aria-label={`Pilihan ${letter}`}
                  />
                  {isKey && <Tag color={COLORS.green} className="text-[10px]">kunci</Tag>}
                </div>
              );
            })}
          </div>
        </div>

        <p className="flex gap-2 rounded-[10px] border-2 border-da-line bg-da-inset px-3 py-2 font-body text-xs text-da-muted">
          <span className="font-bold text-da-cyan">i</span>
          Kunci jawaban disimpan di server dan dicek saat pemain menjawab, tidak dikirim ke frontend. Posisi pilihan diacak setiap kali soal muncul.
        </p>

        {error && !Object.keys(errors).length && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" variant="cta" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan soal'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminQuestionsPage() {
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(location.state?.category || '');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [toast, setToast] = useState('');

  const { rows, meta, loading, error, reload } = useAdminList('/admin/questions', { search, category, page, per_page: 10 });
  const notify = (text) => { setToast(text); setTimeout(() => setToast(''), 2500); };

  const confirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await adminRequest(`/admin/questions/${deleting.id}`, { method: 'DELETE' });
      setDeleting(null);
      notify('Soal dihapus.');
      reload();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <AdminTitle crumb="bank soal" title="Bank Soal Trivia" action={<Button variant="cta" onClick={() => setEditing({})}>+ Tambah soal</Button>} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="cari pertanyaan..." />
        <FilterChip active={!category} onClick={() => { setCategory(''); setPage(1); }}>Semua</FilterChip>
        {CATEGORIES.map((c) => (
          <FilterChip key={c} dot={CATEGORY[c]} active={category === c} onClick={() => { setCategory(category === c ? '' : c); setPage(1); }}>
            {SHORT[c] || c}
          </FilterChip>
        ))}
      </div>

      {toast && <p role="status" className="da-pop-in mb-4 rounded-[10px] border-2 border-da-green px-3 py-2 text-sm text-da-green">{toast}</p>}
      {error && <p role="alert" className="mb-4 rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

      <Panel flat className="overflow-x-auto rounded-[18px] p-4">
        <table className="w-full min-w-[760px] border-separate border-spacing-y-1.5 text-left">
          <thead>
            <tr className="font-mono text-[10px] uppercase tracking-[0.08em] text-da-dim">
              <th className="px-3 py-2 font-bold">#</th><th className="px-3 font-bold">Pertanyaan</th><th className="px-3 font-bold">Kategori</th>
              <th className="px-3 font-bold">Kunci</th><th className="px-3 font-bold">Diubah</th><th className="px-3 font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && (
              <tr><td colSpan={6} className="py-10 text-center font-body text-sm text-da-dim">Tidak ada soal.</td></tr>
            )}
            {rows.map((q, i) => (
              <tr key={q.id} className={i % 2 === 0 ? 'bg-da-inset' : 'bg-da-panel-2/40'}>
                <td className="rounded-l-[10px] px-3 py-3 font-mono text-xs text-da-dim">{String(q.id).padStart(2, '0')}</td>
                <td className="max-w-[420px] truncate px-3 font-body text-sm" title={q.question_text}>{q.question_text}</td>
                <td className="px-3"><CategoryChip category={q.category} /></td>
                <td className="px-3">
                  <span className="flex size-6 items-center justify-center rounded-[6px] border-2 border-da-ink bg-da-green font-display text-xs font-extrabold text-da-ink">{q.correct_answer}</span>
                </td>
                <td className="px-3 font-mono text-xs text-da-dim">{timeAgo(q.updated_at)}</td>
                <td className="rounded-r-[10px] px-3"><RowButtons onEdit={() => setEditing(q)} onDelete={() => { setDeleteError(''); setDeleting(q); }} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination meta={meta} onPage={setPage} noun="soal · kunci jawaban tidak pernah dikirim ke pemain" />
      </Panel>

      {editing && (
        <QuestionForm initial={editing} onClose={() => setEditing(null)} onSaved={(msg) => { setEditing(null); notify(msg); reload(); }} />
      )}
      {deleting && (
        <ConfirmDialog
          title="Hapus soal?"
          message={<>Soal <b className="text-da-text">#{deleting.id}</b> akan dihapus permanen dari bank soal.</>}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </>
  );
}
