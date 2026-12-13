import React, { useState } from 'react';
import { Chip, Panel, Tag } from '../../components/ui';
import { COLORS } from '../../components/ui/theme';
import { AdminTitle, Pagination, timeAgo, useAdminList } from './adminKit';
import SendMessageForm from './SendMessageForm';

// Menu "Inbox": kirim hadiah / pengumuman ke Top N leaderboard atau semua pemain,
// dan lihat riwayat kiriman (berapa pemain yang sudah baca & klaim).
// Untuk pemain tertentu, kirim dari menu Pemain (centang atau tombol di Detail).

const formatDateTime = (value) => (value
  ? new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : '–');

function TargetTag({ message }) {
  if (message.target === 'all') return <Tag color={COLORS.pink}>Semua pemain</Tag>;
  if (message.target === 'top') return <Tag color={COLORS.yellow}>Top {message.target_top}</Tag>;
  return <Tag color={COLORS.cyan}>{message.recipients_count === 1 ? '1 pemain' : 'Pemain dipilih'}</Tag>;
}

function Progress({ value, total, color }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 w-14 overflow-hidden rounded-full bg-da-panel-2"><span className="block h-full rounded-full" style={{ width: `${pct}%`, background: color }} /></span>
      <span className="font-mono text-xs">{value}/{total}</span>
    </span>
  );
}

export default function AdminInboxPage() {
  const [page, setPage] = useState(1);
  const [formKey, setFormKey] = useState(0);
  const [notice, setNotice] = useState('');
  const { rows, meta, loading, error, reload } = useAdminList('/admin/inbox', { page });

  const onSent = (payload) => {
    setNotice(payload.message);
    setFormKey((k) => k + 1); // kosongkan form
    setPage(1);
    reload();
  };

  return (
    <>
      <AdminTitle crumb="inbox" title="Inbox & Hadiah" action={meta && <Chip>{meta.total} pesan terkirim</Chip>} />

      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,540px)_minmax(0,1fr)]">
        <Panel flat className="h-fit w-full max-w-[760px] rounded-[18px] p-5">
          <p className="font-mono text-xs text-da-cyan">// kirim baru</p>
          <h2 className="mb-1 font-display text-xl font-extrabold">Kirim hadiah event</h2>
          <p className="mb-4 font-body text-sm text-da-muted">
            Untuk pemain tertentu, buka menu <b className="text-da-text">Pemain</b> lalu centang pemainnya.
          </p>
          {notice && (
            <p role="status" className="da-pop-in mb-4 flex items-center justify-between gap-3 rounded-[10px] border-2 border-da-green px-3 py-2 text-sm font-bold text-da-green">
              ✓ {notice}
              <button type="button" onClick={() => setNotice('')} className="cursor-pointer text-da-muted" aria-label="Tutup">×</button>
            </p>
          )}
          <SendMessageForm key={formKey} onSent={onSent} />
        </Panel>

        <div className="min-w-0">
          <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-da-dim">Riwayat kiriman</p>
          {error && <p role="alert" className="mb-4 rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}
          <Panel flat className="overflow-x-auto rounded-[18px] p-4">
            <table className="w-full min-w-[720px] border-separate border-spacing-y-1.5 text-left">
              <thead>
                <tr className="font-mono text-[10px] uppercase tracking-[0.08em] text-da-dim">
                  <th className="px-3 py-2 font-bold">Pesan</th><th className="px-3 font-bold">Target</th><th className="px-3 font-bold">Koin</th>
                  <th className="px-3 font-bold">Dibaca</th><th className="px-3 font-bold">Diklaim</th><th className="px-3 font-bold">Dikirim</th>
                </tr>
              </thead>
              <tbody>
                {!loading && rows.length === 0 && (
                  <tr><td colSpan={6} className="py-10 text-center font-body text-sm text-da-dim">Belum ada pesan yang dikirim.</td></tr>
                )}
                {rows.map((m, i) => (
                  <tr key={m.id} className={i % 2 === 0 ? 'bg-da-inset' : 'bg-da-panel-2/40'}>
                    <td className="max-w-[260px] rounded-l-[10px] px-3 py-2.5">
                      <span className="block truncate font-body text-sm font-bold">{m.title}</span>
                      <span className="block truncate font-mono text-[11px] text-da-dim">
                        {m.body || 'tanpa isi'}{m.expires_at && ` · s/d ${formatDateTime(m.expires_at)}`}
                      </span>
                    </td>
                    <td className="px-3">
                      <span className="flex flex-col items-start gap-1">
                        <TargetTag message={m} />
                        <span className="font-mono text-[10px] text-da-dim">{m.recipients_count} penerima</span>
                      </span>
                    </td>
                    <td className="px-3 font-mono text-sm font-bold text-da-yellow">{m.gold > 0 ? m.gold.toLocaleString('id-ID') : <span className="font-normal text-da-faint">–</span>}</td>
                    <td className="px-3"><Progress value={m.read_count} total={m.recipients_count} color={COLORS.cyan} /></td>
                    <td className="px-3">
                      {m.gold > 0
                        ? <Progress value={m.claimed_count} total={m.recipients_count} color={COLORS.yellow} />
                        : <span className="font-mono text-xs text-da-faint">pengumuman</span>}
                    </td>
                    <td className="rounded-r-[10px] px-3">
                      <span className="block font-mono text-xs">{timeAgo(m.sent_at)}</span>
                      <span className="block font-mono text-[10px] text-da-dim">oleh {m.sender}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination meta={meta} onPage={setPage} noun="pesan" />
          </Panel>
        </div>
      </div>
    </>
  );
}
