// import { useEffect, useState } from 'react';
// import { Plus, Trash2 } from 'lucide-react';
// import { Button } from '../components/ui.jsx';
// import { adminApi } from '../lib/api.js';
// import { useToast } from '../context/Toast.jsx';

// // Generic editable table. Saves the whole list to PUT /admin/settings/:section (server validates).
// export default function TableEditor({ section, rows: initial, columns, blank, onSaved, canDelete = () => true, hint }) {
//   const toast = useToast(); const [rows, setRows] = useState(initial); const [busy, setBusy] = useState(false);
//   useEffect(() => setRows(initial), [initial]);
//   const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
//   const set = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
//   const save = async () => { setBusy(true); try { const r = await adminApi.put(`/settings/${section}`, { value: rows }); toast.success('Saved', 'Changes are live for all members.'); onSaved?.(r.value); } catch (e) { toast.error('Not saved', e.message); } finally { setBusy(false); } };
//   return (
//     <div className="col">
//       <div className="table-wrap"><table className="table ed"><thead><tr>{columns.map((c) => <th key={c.k}>{c.l}</th>)}<th /></tr></thead>
//         <tbody>{rows.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.k}>
//           {c.t === 'bool' ? <input type="checkbox" checked={!!r[c.k]} onChange={(e) => set(i, c.k, e.target.checked)} />
//             : c.t === 'select' ? <select value={r[c.k]} onChange={(e) => set(i, c.k, e.target.value)}>{c.options.map((o) => <option key={o}>{o}</option>)}</select>
//               : c.ro ? <span className="muted num">{r[c.k]}</span> : <input className={c.wide ? 'wide' : ''} type={c.t === 'str' ? 'text' : 'number'} step="any" min="0" value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, c.t === 'str' ? e.target.value : e.target.value === '' ? '' : Number(e.target.value))} />}</td>)}
//           <td><button className="icon-btn" disabled={!canDelete(r)} title={canDelete(r) ? 'Delete row' : 'Cannot delete'} onClick={() => setRows((x) => x.filter((_, j) => j !== i))}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>
//       {hint && <p className="small muted">{hint}</p>}
//       <div className="row"><Button variant="ghost" size="sm" icon={Plus} onClick={() => setRows((r) => [...r, { ...blank(r) }])}>Add row</Button><div className="grow" /><Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setRows(initial)}>Discard</Button><Button size="sm" loading={busy} disabled={!dirty} onClick={save}>Save changes</Button></div>
//     </div>
//   );
// }



import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../components/ui.jsx';
import { adminApi } from '../lib/api.js';
import { useToast } from '../context/Toast.jsx';

// Generic editable table. Saves the whole list to PUT /admin/settings/:section (server validates).
export default function TableEditor({ section, rows: initial, columns, blank, onSaved, canDelete = () => true, hint }) {
  const toast = useToast(); const [rows, setRows] = useState(initial); const [busy, setBusy] = useState(false);
  useEffect(() => setRows(initial), [initial]);
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  const set = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const save = async () => { setBusy(true); try { const r = await adminApi.put(`/settings/${section}`, { value: rows }); toast.success('Saved', 'Changes are live for all members.'); onSaved?.(r.value); } catch (e) { toast.error('Not saved', e.message); } finally { setBusy(false); } };
  return (
    <div className="col">
      <div className="table-wrap"><table className="table ed"><thead><tr>{columns.map((c) => <th key={c.k}>{c.l}</th>)}<th /></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{columns.map((c) => <td key={c.k} data-label={c.l}>
          {c.t === 'bool' ? <input type="checkbox" checked={!!r[c.k]} onChange={(e) => set(i, c.k, e.target.checked)} />
            : c.t === 'select' ? <select value={r[c.k]} onChange={(e) => set(i, c.k, e.target.value)}>{c.options.map((o) => <option key={o}>{o}</option>)}</select>
              : c.ro ? <span className="muted num">{r[c.k]}</span> : <input className={c.wide ? 'wide' : ''} type={c.t === 'str' ? 'text' : 'number'} step="any" min="0" value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, c.t === 'str' ? e.target.value : e.target.value === '' ? '' : Number(e.target.value))} />}</td>)}
          <td data-label=""><button className="icon-btn" disabled={!canDelete(r)} title={canDelete(r) ? 'Delete row' : 'Cannot delete'} onClick={() => setRows((x) => x.filter((_, j) => j !== i))}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>
      {hint && <p className="small muted">{hint}</p>}
      <div className="row"><Button variant="ghost" size="sm" icon={Plus} onClick={() => setRows((r) => [...r, { ...blank(r) }])}>Add row</Button><div className="grow" /><Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setRows(initial)}>Discard</Button><Button size="sm" loading={busy} disabled={!dirty} onClick={save}>Save changes</Button></div>
    </div>
  );
}