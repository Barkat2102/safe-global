import { useEffect, useMemo, useState } from 'react';
import { Copy, Lock, Search, Unlock, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge, Button, Card, Empty, ErrorBox, Pagination, Spinner, Stat, Table } from '../components/ui.jsx';
import { CountUp, GrowBar, stagger, rise } from '../components/Anim.jsx';
import TeamTree from '../components/TeamTree.jsx';
import { userApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { compact, copy, fmt, fmtDate } from '../lib/format.js';
import { useToast } from '../context/Toast.jsx';
import { refLink } from './Overview.jsx';

const PAGE = 10;
export default function Team({ goTab }) {
  const { data, loading, error, reload } = useAsync(() => userApi.get('/me/team'), []); const toast = useToast();
  const [level, setLevel] = useState('all'); const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [level, q]);
  const rows = useMemo(() => { const n = q.trim().toLowerCase(); return (data?.downlines || []).filter((d) => (level === 'all' || d.level === Number(level)) && (!n || (d.fullName || '').toLowerCase().includes(n) || d.referralCode.toLowerCase().includes(n))); }, [data, level, q]);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const { stats, levels, downlines, sponsor, you, referralCode } = data; const link = refLink(referralCode); const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const visible = rows.slice((page - 1) * PAGE, page * PAGE); const maxL = Math.max(1, ...downlines.map((d) => d.level));
  return (
    <div className="col gap-l">
      <div className="g4">
        <Stat label="Direct referrals" sub={`${stats.validDirects} valid (200+ SFP)`}><CountUp value={stats.directs} decimals={0} /></Stat>
        <Stat label="Total team"><CountUp value={stats.teamCount} decimals={0} /></Stat>
        <Stat label="Strong (HI) leg"><CountUp value={stats.hi} decimals={0} /></Stat>
        <Stat label="Other legs"><CountUp value={stats.other} decimals={0} /></Stat>
      </div>
      <Card title="Your referral link" action={<Badge tone="info">{stats.unlockedLevels} / 25 levels unlocked</Badge>}>
        <div className="ref-box"><span className="mono">{link}</span><Button size="sm" icon={Copy} onClick={async () => { await copy(link); toast.success('Copied'); }}>Copy link</Button><Button size="sm" variant="ghost" onClick={async () => { await copy(referralCode); toast.success('Code copied'); }}>Code: {referralCode}</Button></div>
      </Card>

      <TeamTree you={you} downlines={downlines} levels={levels} sponsor={sponsor} directPct={data.directPct} />

      <Card title="Team referral matrix" action={<span className="small muted">Click a level to filter the member list below</span>}>
        <motion.div className="auto" variants={stagger} initial="hidden" animate="show" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))' }}>
          {levels.map((l) => (
            <motion.button variants={rise} key={l.level} className={`lvl ${l.unlocked ? 'on' : 'lock'} ${String(level) === String(l.level) ? 'sel' : ''}`} onClick={() => setLevel(String(level) === String(l.level) ? 'all' : l.level)}>
              <div className="row between"><span className="l-n">Level {l.level}</span>{l.unlocked ? <Unlock size={14} className="acc" /> : <Lock size={14} className="muted" />}</div>
              <div className="l-p">{l.pct}%</div>
              <GrowBar value={l.needDirects ? Math.min(1, stats.validDirects / l.needDirects) : 1} tone={l.unlocked ? 'ok' : 'accent'} />
              <div className="tiny muted" style={{ marginTop: 6 }}>{l.count} member{l.count === 1 ? '' : 's'} · {compact(l.business)} SFP</div>
              <div className="tiny muted">{l.unlocked ? <span className="ok">Earning</span> : `Needs ${l.needDirects} valid directs · ${fmt(l.needSelf)} self`}</div>
            </motion.button>))}
        </motion.div>
      </Card>

      <Card pad={false}>
        <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          <h3 className="grow" style={{ fontFamily: 'var(--font-head)', fontSize: 16 }}>Live downlines</h3>
          <div style={{ position: 'relative' }}><Search size={15} style={{ position: 'absolute', left: 11, top: 12, opacity: 0.5 }} /><input className="input" style={{ paddingLeft: 34, width: 240 }} placeholder="Search name or SGXXXXXX" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input" style={{ width: 'auto' }} value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Filter by level"><option value="all">All levels</option>{Array.from({ length: Math.min(25, Math.max(5, maxL)) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>Level {n}</option>)}</select>
        </div>
        {downlines.length === 0 ? <Empty title="Your team is empty" text="Share your referral link from the overview page. Members appear here as soon as they register under you." />
          : rows.length === 0 ? <Empty title="No members match your filters" text="Try a different level or search term." /> : (
            <div style={{ padding: '4px 20px 16px' }}>
              <Table rows={visible} rowKey={(d) => d.referralCode} cols={[
                { h: 'Full name', render: (d) => <b>{d.fullName}</b> }, { h: 'User ID', render: (d) => <span className="mono">{d.referralCode}</span> }, { h: 'Level', render: (d) => <Badge tone="info">L{d.level}</Badge> },
                { h: 'Rank', render: (d) => (d.rank === '-' ? <span className="muted">-</span> : <span className="rank-badge" style={{ fontSize: 11 }}>{d.rank}</span>) }, { h: 'Staked (SFP)', render: (d) => (d.stakedAmount > 0 ? fmt(d.stakedAmount) : <span className="muted">none</span>), cls: 'r' }, { h: 'Their team', render: (d) => d.teamCount, cls: 'r' }, { h: 'Joined (UTC)', render: (d) => fmtDate(d.createdAt), cls: 'nw' }]} />
              <Pagination page={page} pages={pages} total={rows.length} onPage={setPage} />
            </div>)}
      </Card>
    </div>
  );
}