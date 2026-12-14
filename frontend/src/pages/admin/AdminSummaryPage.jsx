import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panel } from '../../components/ui';
import { CATEGORY, COLORS, RARITY } from '../../components/ui/theme';
import { AdminTitle, adminRequest, timeAgo } from './adminKit';

const RARITY_NAME = { 5: 'Legendary', 4: 'Epic', 3: 'Common' };
const ACTION_COLOR = { tambah: COLORS.green, ubah: COLORS.yellow, hapus: COLORS.pink };
const ACTION_SIGN = { tambah: '+', ubah: '~', hapus: '-' };

function StatCard({ label, value, sub, color }) {
  return (
    <Panel className="flex flex-col gap-1 rounded-[16px] p-5">
      <span className="h-1 w-8 rounded-full" style={{ background: color }} aria-hidden />
      <span className="mt-2 font-body text-sm text-da-muted">{label}</span>
      <span className="font-display text-4xl font-extrabold leading-tight">{value ?? '–'}</span>
      <span className="font-mono text-[11px] text-da-dim">{sub}</span>
    </Panel>
  );
}

export default function AdminSummaryPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminRequest('/admin/summary')
      .then((p) => setData(p.data))
      .catch((err) => (err.status === 401 ? navigate('/admin/login', { replace: true }) : setError(err.message)));
  }, [navigate]);

  const cards = data?.cards;
  const questions = data?.questions;
  const rarityMax = Math.max(1, ...Object.values(cards?.by_rarity || { x: 1 }));

  return (
    <>
      <AdminTitle crumb="ringkasan" title="Ringkasan" />
      {error && <p role="alert" className="mb-5 rounded-[10px] border-2 border-da-pink px-3 py-2 text-sm text-da-pink">{error}</p>}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total kartu" value={cards?.total} color={COLORS.cyan}
          sub={cards ? `${cards.by_rarity[5]} × 5★ / ${cards.by_rarity[4]} × 4★ / ${cards.by_rarity[3]} × 3★` : ''} />
        <StatCard label="Bank soal" value={questions?.total} color={COLORS.yellow}
          sub={questions ? `${Object.keys(questions.by_category).length} kategori` : ''} />
        <StatCard label="Pemain terdaftar" value={data?.players.total} color={COLORS.green}
          sub={data ? `+${data.players.new_this_week} minggu ini` : ''} />
        <StatCard label="Match dimainkan" value={data?.matches.total} color={COLORS.pink}
          sub={data ? `vs Bot ${data.matches.bot_percent}% · PvP ${data.matches.pvp_percent}%` : ''} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Panel className="flex flex-col gap-4 rounded-[18px] p-6">
          <h2 className="font-display text-lg font-extrabold">Kartu per rarity</h2>
          {[5, 4, 3].map((r) => {
            const n = cards?.by_rarity?.[r] ?? 0;
            return (
              <div key={r} className="grid grid-cols-[110px_1fr_32px] items-center gap-3">
                <span className="font-body text-sm font-bold">{r}★ {RARITY_NAME[r]}</span>
                <span className="h-3 overflow-hidden rounded-full bg-da-inset">
                  <span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${(n / rarityMax) * 100}%`, background: RARITY[r].color }} />
                </span>
                <span className="text-right font-mono text-sm font-bold" style={{ color: RARITY[r].color }}>{n}</span>
              </div>
            );
          })}
        </Panel>

        <Panel className="flex flex-col gap-4 rounded-[18px] p-6">
          <h2 className="font-display text-lg font-extrabold">Soal per kategori</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.entries(questions?.by_category || {}).map(([cat, n]) => (
              <button
                key={cat}
                type="button"
                onClick={() => navigate('/admin/questions', { state: { category: cat } })}
                className="flex cursor-pointer flex-col items-start gap-0.5 rounded-[12px] border-2 border-da-line bg-da-inset px-3.5 py-2.5 text-left hover:border-da-cyan"
              >
                <span className="flex items-center gap-2 font-body text-sm font-bold">
                  <span className="size-2.5 rounded-full" style={{ background: CATEGORY[cat] }} aria-hidden />{cat}
                </span>
                <span className="font-mono text-[11px] text-da-dim">{n} soal</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <Panel className="mt-5 flex flex-col gap-3 rounded-[18px] p-6">
        <h2 className="font-display text-lg font-extrabold">Perubahan terakhir</h2>
        {(data?.recent || []).length === 0 && <p className="font-body text-sm text-da-dim">Belum ada perubahan.</p>}
        {(data?.recent || []).map((item, i) => (
          <div key={i} className="grid grid-cols-[90px_1fr_auto] items-center gap-3 rounded-[10px] border-2 border-da-line bg-da-inset px-4 py-2.5">
            <span className="font-mono text-xs font-bold" style={{ color: ACTION_COLOR[item.action] }}>{ACTION_SIGN[item.action]} {item.action}</span>
            <span className="truncate font-body text-sm">{item.label}</span>
            <span className="font-mono text-[11px] text-da-dim">{timeAgo(item.at)}</span>
          </div>
        ))}
      </Panel>
    </>
  );
}
