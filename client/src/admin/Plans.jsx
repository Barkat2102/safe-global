import { useEffect, useState } from 'react';
import { Button, Card, ErrorBox, Spinner } from '../components/ui.jsx';
import TableEditor from './TableEditor.jsx';
import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { useToast } from '../context/Toast.jsx';

const SECTIONS = {
  terms: { label: 'Terms' },
  directBonus: { label: 'Direct bonus', cols: [{ k: 'level', l: 'Level' }, { k: 'pct', l: 'Bonus % of stake' }], blank: (r) => ({ level: r.length + 1, pct: 0 }), hint: 'One-time % of a downline member’s stake, paid to uplines up to the listed levels (upline needs a valid stake).' },
  levelBonus: { label: 'Level income', cols: [{ k: 'from', l: 'From level' }, { k: 'to', l: 'To level' }, { k: 'pct', l: '% of team ROI' }], blank: () => ({ from: 1, to: 1, pct: 0 }), hint: 'Percent of each downline member’s daily ROI paid to the upline at that depth. Levels 1-25.' },
  levelOpen: { label: 'Level unlock', cols: [{ k: 'from', l: 'From level' }, { k: 'to', l: 'To level' }, { k: 'directs', l: 'Valid directs needed' }], blank: () => ({ from: 1, to: 1, directs: 1 }), hint: 'Valid direct = direct referral with at least “valid count” SFP staked (see Terms).' },
  selfBusiness: { label: 'Self business', cols: [{ k: 'level', l: 'Level' }, { k: 'amount', l: 'Self stake needed (SFP)' }], blank: (r) => ({ level: r.length + 1, amount: 0 }), hint: 'Own active stake required to receive income from each level.' },
  ranks: { label: 'Ranks', cols: [{ k: 'rank', l: 'Rank', t: 'str' }, { k: 'self', l: 'Self business' }, { k: 'hi', l: 'HI leg business' }, { k: 'other', l: 'Other legs business' }, { k: 'reward', l: 'Reward SFP / day' }], blank: (r) => ({ rank: `F${r.length + 1}`, self: 0, hi: 0, other: 0, reward: 0 }), hint: 'Keep ranks in ascending order. HI leg = strongest direct leg; Other legs = all remaining legs combined.' },
  starClub: { label: 'Star Club', cols: [{ k: 'stars', l: 'Stars' }, { k: 'pct', l: '% of monthly turnover' }, { k: 'ranks', l: 'Ranks (comma separated)', t: 'str' }], blank: (r) => ({ stars: r.length + 1, pct: 0, ranks: '' }), hint: 'Pool = % of the month’s new stake turnover, split equally among qualified achievers of those ranks.' },
};
const TERM_FIELDS = [['tokenSymbol', 'Token symbol', 'text'], ['minDeposit', 'Minimum deposit / stake', 'number'], ['minWithdraw', 'Minimum withdrawal', 'number'], ['withdrawFeePct', 'Withdrawal deduction %', 'number'], ['validCount', 'Valid count (SFP)', 'number'], ['monthlyOtherLegPct', 'Monthly other-leg new business % (0 = off)', 'number']];
const TERM_FLAGS = [['oneXRule', 'Block early principal withdrawal after 1X income'], ['depositsOpen', 'Deposits open'], ['withdrawalsOpen', 'Withdrawals open'], ['registrationOpen', 'Registration open']];

function Terms({ terms, reload }) {
  const toast = useToast(); const [t, setT] = useState(terms); const [busy, setBusy] = useState(false); useEffect(() => setT(terms), [terms]);
  const save = async () => { setBusy(true); try { await adminApi.put('/settings/terms', { value: t }); toast.success('Terms saved'); reload(); } catch (e) { toast.error('Not saved', e.message); } finally { setBusy(false); } };
  return (
    <div className="col"><div className="g3">{TERM_FIELDS.map(([k, l, ty]) => <label className="field" key={k}><span className="field-l">{l}</span><input type={ty} value={t[k]} onChange={(e) => setT({ ...t, [k]: ty === 'number' ? e.target.value : e.target.value })} /></label>)}</div>
      <div className="g2">{TERM_FLAGS.map(([k, l]) => <label className="row" key={k} style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!t[k]} onChange={(e) => setT({ ...t, [k]: e.target.checked })} style={{ width: 18, height: 18, accentColor: '#34D399' }} /><span>{l}</span></label>)}</div>
      <div><Button loading={busy} onClick={save} disabled={JSON.stringify(t) === JSON.stringify(terms)}>Save terms</Button></div></div>
  );
}
export default function Plans() {
  const [sec, setSec] = useState('terms'); const { data, loading, error, reload } = useAsync(() => adminApi.get('/settings'), []);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  const def = SECTIONS[sec];
  return (
    <Card><div className="sub-tabs">{Object.entries(SECTIONS).map(([k, v]) => <button key={k} className={sec === k ? 'on' : ''} onClick={() => setSec(k)}>{v.label}</button>)}</div>
      {sec === 'terms' ? <Terms terms={data.settings.terms} reload={reload} /> : <TableEditor key={sec} section={sec} rows={data.settings[sec]} columns={def.cols} blank={def.blank} hint={def.hint} onSaved={reload} />}</Card>
  );
}
