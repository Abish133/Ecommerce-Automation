import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Drawer, Field, Empty, Table, Confirm } from '../../components/ui';
import { Key, Plus } from 'lucide-react';

const EMPTY = { keyword: '', response: '', matchType: 'contains', isActive: true };

export default function Keywords() {
  const [keywords, setKeywords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await api.get('/keywords'); setKeywords(data); }
    catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setDrawerOpen(true); };
  const openEdit = (k) => { setEditing(k); setForm({ keyword: k.keyword, response: k.response, matchType: k.matchType, isActive: k.isActive }); setDrawerOpen(true); };

  const save = async () => {
    if (!form.keyword || !form.response) return toast.error('Keyword and response required');
    setSaving(true);
    try {
      if (editing) { await api.put(`/keywords/${editing.id}`, form); toast.success('Updated'); }
      else { await api.post('/keywords', form); toast.success('Keyword added'); }
      setDrawerOpen(false); load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const toggle = async (kw) => {
    try { await api.put(`/keywords/${kw.id}`, { isActive: !kw.isActive }); load(); }
    catch { toast.error('Failed'); }
  };

  const del = async (id) => {
    try { await api.delete(`/keywords/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Keywords</h1><p className="text-sm text-gray-400">Auto-reply when customers send these words</p></div>
        <button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> Add Keyword</button>
      </div>
      <div className="card">
        <Table loading={loading} headers={['Keyword', 'Match Type', 'Response Preview', 'Triggers', 'Status', 'Actions']}>
          {keywords.length === 0 && !loading ? (
            <tr><td colSpan={6}><Empty Icon={Key} title="No keywords yet" desc="Add keywords to auto-reply on WhatsApp" action={<button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> Add Keyword</button>} /></td></tr>
          ) : keywords.map(k => (
            <tr key={k.id} className="table-row">
              <td className="py-3 pr-4"><code className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-lg text-sm font-mono">{k.keyword}</code></td>
              <td className="py-3 pr-4"><span className="badge badge-blue">{k.matchType}</span></td>
              <td className="py-3 pr-4 text-sm text-gray-600 max-w-xs truncate">{k.response}</td>
              <td className="py-3 pr-4 text-sm text-gray-500">{k.triggerCount}</td>
              <td className="py-3 pr-4"><button onClick={() => toggle(k)} className={`badge cursor-pointer ${k.isActive ? 'badge-green' : 'badge-gray'}`}>{k.isActive ? 'Active' : 'Off'}</button></td>
              <td className="py-3">
                <div className="flex gap-1.5">
                  <button className="btn-ghost text-xs px-2 py-1" onClick={() => openEdit(k)}>Edit</button>
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500" onClick={() => setConfirm({ id: k.id })}>Del</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </div>
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Keyword' : 'Add Keyword'}
        footer={<><button className="btn-secondary flex-1" onClick={() => setDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></>}>
        <Field label="Keyword / Phrase" required hint="When a customer sends this, auto-reply will trigger">
          <input className="input" value={form.keyword} onChange={e => setForm(f => ({ ...f, keyword: e.target.value }))} placeholder="e.g. hi, hello, menu, price" />
        </Field>
        <Field label="Match Type">
          <select className="input" value={form.matchType} onChange={e => setForm(f => ({ ...f, matchType: e.target.value }))}>
            <option value="contains">Contains (message includes keyword)</option>
            <option value="exact">Exact match only</option>
          </select>
        </Field>
        <Field label="Auto-Reply Message" required hint="Use *text* for bold, _text_ for italic in WhatsApp">
          <textarea className="input resize-none h-44" value={form.response} onChange={e => setForm(f => ({ ...f, response: e.target.value }))} placeholder="Type your auto-reply here..." />
          <p className="mt-1 text-xs text-gray-400">{form.response.length} chars</p>
        </Field>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} />
          Active (enable this keyword reply)
        </label>
      </Drawer>
      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => del(confirm.id)} title="Delete Keyword" message="Delete this keyword reply?" danger />
    </div>
  );
}
