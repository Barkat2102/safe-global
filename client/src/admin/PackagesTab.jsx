import { Card, ErrorBox, Spinner } from '../components/ui.jsx';
import TableEditor from './TableEditor.jsx';
import { adminApi } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';

const COLS = [
  { k: 'name', l: 'Name', t: 'str' }, { k: 'type', l: 'Type', t: 'select', options: ['flexible', 'fixed'] }, { k: 'minAmount', l: 'Min / fixed (SFP)' }, { k: 'maxAmount', l: 'Max (0 = none)' },
  { k: 'roiMin', l: 'ROI min %/day' }, { k: 'roiMax', l: 'ROI max %/day' }, { k: 'ctoMin', l: 'CTO min %/mo' }, { k: 'ctoMax', l: 'CTO max %/mo' }, { k: 'lockMonths', l: 'Lock (months)' },
  { k: 'earlyExit', l: 'Early exit', t: 'bool' }, { k: 'slots', l: 'Slots (0 = ∞)' }, { k: 'sold', l: 'Sold' }, { k: 'active', l: 'Active', t: 'bool' }, { k: 'desc', l: 'Description', t: 'str', wide: true },
];
export default function PackagesTab() {
  const { data, loading, error, reload } = useAsync(() => adminApi.get('/settings'), []);
  if (loading && !data) return <Spinner />; if (error) return <ErrorBox error={error} retry={reload} />;
  return (
    <div className="col gap-l">
      <Card title="Package manager"><p className="small muted mb">Nothing is hardcoded: every package below is stored in the database and shown live on the landing page and member panel. A package becomes <b>sold out</b> automatically when Sold ≥ Slots. Fixed packages force min = max. Lock 0 = no lock. “Early exit” allows principal withdrawal before the lock ends (income earned is deducted; blocked after 1X).</p>
        <TableEditor section="packages" rows={data.settings.packages} columns={COLS} onSaved={reload} confirmDelete={(r) => ({
            title: 'Delete this package?', name: r.name,
            text: r.sold ? `${r.sold} sale(s) already exist. Existing members keep their stakes and income, but nobody can buy this package again.` : 'This package has no sales yet and will be removed completely.',
            note: 'The change goes live only after you press Save changes.', confirmLabel: 'Delete package',
          })}
          blank={(rows) => ({ id: `pkg-${Date.now().toString(36)}`, name: 'New package', type: 'flexible', minAmount: 100, maxAmount: 0, roiMin: 0.2, roiMax: 1, ctoMin: 0, ctoMax: 0, lockMonths: 0, earlyExit: true, slots: 0, sold: 0, active: false, desc: '' })}
          hint="New packages start inactive - tick Active to publish. Use the bin icon to delete a package, then press Save changes (packages with sales keep working for existing members). To only hide a package, untick Active." /></Card>
    </div>
  );
}