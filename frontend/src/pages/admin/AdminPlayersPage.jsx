import React, { useEffect, useState } from 'react';
import { AdminBadge, Avatar, Button, Chip, Panel, Tag, isAdminPlayer } from '../../components/ui';
import { COLORS, avatarColor } from '../../components/ui/theme';
import { AdminTitle, FilterChip, Modal, Pagination, SearchBox, adminRequest, timeAgo, useAdminList } from './adminKit';
import SendMessageForm, { BOT_EMAIL } from './SendMessageForm';

// Menu "Pemain": daftar pemain + rank PvP, klik untuk melihat detail.
// Centang beberapa pemain (atau buka Detail) untuk mengirim hadiah ke inbox mereka.

const SORTS = [
  { key: 'newest', label: 'Terbaru' },
  { key: 'gold', label: 'Gold terbanyak' },
  { key: 'name', label: 'Nama A–Z' },
];
const KIND_LABEL = { bot: 'vs Bot', pvp: 'PvP 1v1', ffa: 'FFA', team: 'Tim 2v2' };
const PODIUM = { 1: '#f5b700', 2: '#c0c7d6', 3: '#d08a4e' };

const formatDate = (value) => (value ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

function RankBadge({ rank }) {
  if (!rank) return <span className="font-mono text-xs text-da-faint">–</span>;
  const color = PODIUM[rank];
  return color
    ? <Tag color={color} outlined className="text-[11px]">#{rank}</Tag>
    : <span className="font-mono text-sm font-bold text-da-text">#{rank}</span>;
}

function StatTile({ label, value, color = COLORS.text }) {
  return (
    <div className="flex flex-col rounded-[12px] border-2 border-da-line bg-da-inset px-3.5 py-2.5">
      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-da-dim">{label}</span>
      <span className="font-display text-xl font-extrabold" style={{ color }}>{value}</span>
    </div>
  );
}

function SentNotice({ message, onClose }) {
  return (
    <div className="da-pop-in flex flex-col items-center gap-4 py-4 text-center">
      <span className="text-5xl" aria-hidden>✉</span>
      <p className="font-display text-2xl font-extrabold text-da-green">{message}</p>
      <p className="font-body text-sm text-da-muted">Pemain akan melihatnya di Inbox dan mengklaim koinnya sendiri.</p>
      <Button onClick={onClose}>Selesai</Button>
    </div>
  );
}

function PlayerDetail({ playerId, onClose }) {
  const [player, setPlayer] = useState(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('detail'); // detail | send | sent
  const [sentMessage, setSentMessage] = useState('');

  useEffect(() => {
    adminRequest(`/admin/players/${playerId}`).then((p) => setPlayer(p.data)).catch((err) => setError(err.message));
  }, [playerId]);

  return (
    <Modal
      title={player ? (mode === 'detail' ? player.name : `Kirim hadiah ke ${player.name}`) : 'Detail pemain'}
      eyebrow={mode === 'detail' ? 'players · detail' : 'players · inbox'}
      onClose={onClose}
      width={720}
    >
      {error && <p role="alert" className="rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}
      {!player && !error && <p className="py-10 text-center font-mono text-sm text-da-cyan">memuat...</p>}
      {player && mode === 'send' && (
        <SendMessageForm
          recipients={[{ id: player.id, name: player.name }]}
          onCancel={() => setMode('detail')}
          onSent={(payload) => { setSentMessage(payload.message); setMode('sent'); }}
        />
      )}
      {player && mode === 'sent' && <SentNotice message={sentMessage} onClose={() => setMode('detail')} />}
      {player && mode === 'detail' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={player.name} src={player.avatar_url} color={COLORS.cyan} size={72} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-mono text-sm text-da-muted">{player.email}{isAdminPlayer(player) && <AdminBadge />}</p>
              <p className="font-body text-sm text-da-dim">Bergabung {formatDate(player.created_at)}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-da-dim">Rank PvP</span>
              {player.pvp_rank
                ? <span className="font-display text-3xl font-extrabold" style={{ color: PODIUM[player.pvp_rank] || COLORS.text }}>#{player.pvp_rank}</span>
                : <span className="font-body text-sm text-da-dim">belum pernah PvP</span>}
            </div>
          </div>

          {player.email === BOT_EMAIL ? (
            <p className="rounded-[12px] border-2 border-dashed border-da-line px-3.5 py-2.5 font-body text-sm text-da-dim">Ini akun AI Bot, tidak bisa menerima pesan.</p>
          ) : (
            <Button variant="cta" size="sm" className="self-start" onClick={() => setMode('send')}>✉ Kirim hadiah / pesan</Button>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Gold" value={player.gold.toLocaleString('id-ID')} color={COLORS.yellow} />
            <StatTile label="Match" value={player.matches_played} />
            <StatTile label="Menang" value={`${player.wins} (${player.win_rate}%)`} color={COLORS.green} />
            <StatTile label="Koleksi" value={`${player.cards_owned}/${player.total_cards}`} color={COLORS.cyan} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[12px] border-2 border-da-line bg-da-inset px-3.5 py-2.5">
              <p className="font-mono text-[10px] font-bold uppercase text-da-dim">PvP</p>
              <p className="font-body text-sm font-bold">{player.pvp_wins} menang dari {player.pvp_matches} match</p>
            </div>
            <div className="rounded-[12px] border-2 border-da-line bg-da-inset px-3.5 py-2.5">
              <p className="font-mono text-[10px] font-bold uppercase text-da-dim">Deck aktif</p>
              <p className="font-body text-sm font-bold">{player.active_deck ? `${player.active_deck.name} (${player.active_deck.card_count}/15)` : 'belum ada'}</p>
            </div>
            <div className="rounded-[12px] border-2 border-da-line bg-da-inset px-3.5 py-2.5">
              <p className="font-mono text-[10px] font-bold uppercase text-da-dim">Pity gacha</p>
              <p className="font-body text-sm font-bold">{player.pity_counter} / 50</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-da-dim">Match terakhir</p>
            {player.recent_matches.length === 0 && <p className="font-body text-sm text-da-dim">Belum pernah main.</p>}
            {player.recent_matches.map((m) => (
              <div key={m.room_code} className="flex items-center gap-3 rounded-[10px] border-2 border-da-line bg-da-inset px-3 py-2">
                <Tag color={m.is_winner ? COLORS.green : COLORS.pink} outlined className="w-[72px] justify-center text-[10px]">{m.is_winner ? 'MENANG' : 'KALAH'}</Tag>
                <span className="flex-1 font-mono text-xs text-da-muted">{KIND_LABEL[m.kind]} · room {m.room_code}</span>
                <span className="font-mono text-[11px] text-da-dim">{timeAgo(m.finished_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function AdminPlayersPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [selected, setSelected] = useState({}); // id → { id, name }, tetap tersimpan walau pindah halaman
  const [sendOpen, setSendOpen] = useState(false);
  const [sentMessage, setSentMessage] = useState('');

  const { rows, meta, loading, error } = useAdminList('/admin/players', { search, sort, page, per_page: 10 });

  const selectable = rows.filter((p) => p.email !== BOT_EMAIL);
  const selectedList = Object.values(selected);
  const allOnPage = selectable.length > 0 && selectable.every((p) => selected[p.id]);

  const toggleOne = (p) => setSelected((prev) => {
    const next = { ...prev };
    if (next[p.id]) delete next[p.id]; else next[p.id] = { id: p.id, name: p.name };
    return next;
  });
  const togglePage = () => setSelected((prev) => {
    const next = { ...prev };
    selectable.forEach((p) => { if (allOnPage) delete next[p.id]; else next[p.id] = { id: p.id, name: p.name }; });
    return next;
  });
  const closeSend = () => { setSendOpen(false); setSentMessage(''); };

  return (
    <>
      <AdminTitle crumb="pemain" title="Pemain" action={meta && <Chip>{meta.total} pemain terdaftar</Chip>} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="cari nama atau email..." />
        {SORTS.map((s) => (
          <FilterChip key={s.key} active={sort === s.key} onClick={() => { setSort(s.key); setPage(1); }}>{s.label}</FilterChip>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

      {selectedList.length > 0 && (
        <div className="da-pop-in mb-4 flex flex-wrap items-center gap-3 rounded-[14px] border-2 border-da-yellow bg-da-panel px-4 py-3">
          <span className="font-body text-sm font-bold"><span className="text-da-yellow">{selectedList.length}</span> pemain dipilih</span>
          <Button variant="cta" size="sm" onClick={() => setSendOpen(true)}>✉ Kirim hadiah</Button>
          <button type="button" onClick={() => setSelected({})} className="cursor-pointer font-body text-xs font-bold text-da-muted hover:text-da-pink">Batal pilih</button>
        </div>
      )}

      <Panel flat className="overflow-x-auto rounded-[18px] p-4">
        <table className="w-full min-w-[920px] border-separate border-spacing-y-1.5 text-left">
          <thead>
            <tr className="font-mono text-[10px] uppercase tracking-[0.08em] text-da-dim">
              <th className="w-10 pl-3">
                <input type="checkbox" checked={allOnPage} onChange={togglePage} disabled={!selectable.length} aria-label="Pilih semua pemain di halaman ini" className="size-4 cursor-pointer accent-[#22d3ee]" />
              </th>
              <th className="px-3 py-2 font-bold">Pemain</th><th className="px-3 font-bold">Rank PvP</th><th className="px-3 font-bold">Gold</th>
              <th className="px-3 font-bold">Match</th><th className="px-3 font-bold">Win rate</th><th className="px-3 font-bold">Kartu</th>
              <th className="px-3 font-bold">Bergabung</th><th className="px-3 font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && (
              <tr><td colSpan={9} className="py-10 text-center font-body text-sm text-da-dim">Tidak ada pemain.</td></tr>
            )}
            {rows.map((p, i) => (
              <tr key={p.id} className={selected[p.id] ? 'bg-[#2e2a17]' : i % 2 === 0 ? 'bg-da-inset' : 'bg-da-panel-2/40'}>
                <td className="rounded-l-[10px] pl-3">
                  {p.email === BOT_EMAIL
                    ? <span className="font-mono text-[10px] text-da-faint" title="Akun AI Bot tidak bisa menerima pesan">–</span>
                    : <input type="checkbox" checked={!!selected[p.id]} onChange={() => toggleOne(p)} aria-label={`Pilih ${p.name}`} className="size-4 cursor-pointer accent-[#22d3ee]" />}
                </td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-3">
                    <Avatar name={p.name} src={p.avatar_url} color={avatarColor(i)} size={36} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 truncate font-body text-sm font-bold">{p.name}{p.email === BOT_EMAIL && <Tag color={COLORS.panel2} textColor={COLORS.muted} className="text-[9px]">BOT</Tag>}{isAdminPlayer(p) && <AdminBadge className="text-[9px]" />}</span>
                      <span className="block truncate font-mono text-[11px] text-da-dim">{p.email}</span>
                    </span>
                  </span>
                </td>
                <td className="px-3"><RankBadge rank={p.pvp_rank} /></td>
                <td className="px-3 font-mono text-sm font-bold text-da-yellow">{p.gold.toLocaleString('id-ID')}</td>
                <td className="px-3 font-mono text-sm">{p.matches_played} <span className="text-da-dim">({p.wins}M · {p.losses}K)</span></td>
                <td className="px-3">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-16 overflow-hidden rounded-full bg-da-panel-2"><span className="block h-full rounded-full bg-da-cyan" style={{ width: `${p.win_rate}%` }} /></span>
                    <span className="font-mono text-xs">{p.win_rate}%</span>
                  </span>
                </td>
                <td className="px-3 font-mono text-sm text-da-cyan">{p.cards_owned}</td>
                <td className="px-3 font-mono text-xs text-da-dim">{formatDate(p.created_at)}</td>
                <td className="rounded-r-[10px] px-3">
                  <button type="button" onClick={() => setOpenId(p.id)} className="cursor-pointer rounded-[7px] border-2 border-da-line bg-da-panel-2 px-2.5 py-1 font-body text-xs font-bold text-da-cyan hover:border-da-cyan">
                    Detail
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination meta={meta} onPage={setPage} noun="pemain" />
      </Panel>

      {openId && <PlayerDetail playerId={openId} onClose={() => setOpenId(null)} />}

      {sendOpen && (
        <Modal title="Kirim hadiah" eyebrow="players · inbox" onClose={closeSend} width={720}>
          {sentMessage
            ? <SentNotice message={sentMessage} onClose={closeSend} />
            : (
              <SendMessageForm
                recipients={selectedList}
                onCancel={closeSend}
                onSent={(payload) => { setSentMessage(payload.message); setSelected({}); }}
              />
            )}
        </Modal>
      )}
    </>
  );
}
