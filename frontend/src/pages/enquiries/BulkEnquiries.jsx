import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { ClipboardList, Check, X, MessageSquare, Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { Spinner, Empty, Pagination, Drawer, Field } from '../../components/ui';

const STATUS_COLOR = { pending: 'bg-amber-100 text-amber-700', quoted: 'bg-blue-100 text-blue-700', converted: 'bg-emerald-100 text-emerald-700', rejected: 'bg-red-100 text-red-600' };

export default function BulkEnquiries() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [newEnq, setNewEnq] = useState({ name: '', phone: '', email: '', company: '', items: [{ productName: '', quantity: '', unit: 'pcs', notes: '' }], message: '' });
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/ecommerce/bulk-enquiries', { params: { page, limit: 15, ...(filter && { status: filter }) } });
      setEnquiries(res.data.enquiries);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [page, filter]);

  useEffect(() => { load(); }, [load]);

  const openUpdate = (enq) => { setEditing(enq); setEditForm({ status: enq.status, quotedAmount: enq.quotedAmount || '', notes: enq.notes || '' }); setDrawerOpen(true); };
  const saveUpdate = async () => {
    setSaving(true);
    try {
      await api.put(`/ecommerce/bulk-enquiries/${editing.id}`, editForm);
      toast.success('Updated'); setDrawerOpen(false); load();
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const saveNew = async () => {
    if (!newEnq.name || !newEnq.phone) return toast.error('Name and phone required');
    setSaving(true);
    try {
      await api.post('/ecommerce/bulk-enquiries', { ...newEnq, source: 'manual' });
      toast.success('Enquiry created'); setAddOpen(false); load();
      setNewEnq({ name: '', phone: '', email: '', company: '', items: [{ productName: '', quantity: '', unit: 'pcs', notes: '' }], message: '' });
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const counts = { all: enquiries.length };
  const pending = enquiries.filter(e => e.status === 'pending').length;
  const quoted = enquiries.filter(e => e.status === 'quoted').length;
  const converted = enquiries.filter(e => e.status === 'converted').length;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Bulk Enquiries</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} total enquiries</p>
        </div>
        <button onClick={() => setAddOpen(true)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Add Enquiry</button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[{ label: 'Total', value: total, color: 'bg-gray-50 text-gray-700' }, { label: 'Pending', value: pending, color: 'bg-amber-50 text-amber-700' }, { label: 'Quoted', value: quoted, color: 'bg-blue-50 text-blue-700' }, { label: 'Converted', value: converted, color: 'bg-emerald-50 text-emerald-700' }].map(s => (
          <div key={s.label} className={`${s.color} rounded-xl p-3`}><div className="text-2xl font-bold">{s.value}</div><div className="text-xs font-medium mt-0.5">{s.label}</div></div>
        ))}
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {['', 'pending', 'quoted', 'converted', 'rejected'].map(s => (
          <button key={s} onClick={() => { setFilter(s); setPage(1); }} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === s ? 'bg-emerald-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
            {s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All'}
          </button>
        ))}
      </div>

      {loading ? <div className="flex justify-center py-12"><Spinner /></div> : enquiries.length === 0 ? <Empty message="No enquiries" /> : (
        <div className="space-y-3">
          {enquiries.map(enq => {
            const items = Array.isArray(enq.items) ? enq.items : [];
            const isExpanded = expanded[enq.id];
            return (
              <div key={enq.id} className="bg-white rounded-2xl border border-gray-100 p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900">{enq.name}</span>
                      {enq.company && <span className="text-sm text-gray-500">· {enq.company}</span>}
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[enq.status]}`}>{enq.status}</span>
                      <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{enq.source}</span>
                    </div>
                    <div className="text-sm text-gray-500 mt-1 flex flex-wrap gap-3">
                      <span>📞 {enq.phone}</span>
                      {enq.email && <span>✉️ {enq.email}</span>}
                      <span>📅 {new Date(enq.createdAt).toLocaleDateString('en-IN')}</span>
                      {enq.quotedAmount && <span className="text-emerald-600 font-medium">Quote: ₹{enq.quotedAmount.toLocaleString()}</span>}
                    </div>
                    <div className="mt-2 text-sm">
                      <div className="flex items-center gap-1 text-gray-600 font-medium mb-1">
                        <ClipboardList size={13} /> {items.length} item{items.length !== 1 ? 's' : ''}
                        <button onClick={() => setExpanded(p => ({ ...p, [enq.id]: !p[enq.id] }))} className="ml-1 text-gray-400">
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                      {isExpanded && (
                        <div className="space-y-1 pl-2">
                          {items.map((item, i) => (
                            <div key={i} className="text-xs text-gray-600">
                              {item.productName || item.description} {item.quantity && `· ${item.quantity} ${item.unit || 'pcs'}`} {item.notes && `· ${item.notes}`}
                            </div>
                          ))}
                          {enq.message && <p className="text-xs text-gray-500 mt-1 italic">"{enq.message}"</p>}
                          {enq.notes && <p className="text-xs text-gray-500 mt-1">Notes: {enq.notes}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                  <button onClick={() => openUpdate(enq)} className="btn-secondary text-xs px-3 py-1.5 flex-shrink-0 ml-2">Update</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pages > 1 && <div className="mt-4"><Pagination page={page} pages={pages} onChange={setPage} /></div>}

      {/* Update Drawer */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Update Enquiry">
        <div className="space-y-4">
          <Field label="Status">
            <select value={editForm.status} onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))} className="input">
              {['pending','quoted','converted','rejected'].map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Quoted Amount (₹)">
            <input type="number" value={editForm.quotedAmount} onChange={e => setEditForm(p => ({ ...p, quotedAmount: e.target.value }))} placeholder="Optional" className="input" />
          </Field>
          <Field label="Internal Notes">
            <textarea value={editForm.notes} onChange={e => setEditForm(p => ({ ...p, notes: e.target.value }))} className="input h-24 resize-none" placeholder="Internal notes…" />
          </Field>
          <div className="flex gap-2 pt-2">
            <button onClick={saveUpdate} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : 'Update'}</button>
            <button onClick={() => setDrawerOpen(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      </Drawer>

      {/* Add Enquiry Drawer */}
      <Drawer open={addOpen} onClose={() => setAddOpen(false)} title="Add Bulk Enquiry">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name *"><input value={newEnq.name} onChange={e => setNewEnq(p => ({ ...p, name: e.target.value }))} className="input" /></Field>
            <Field label="Phone *"><input value={newEnq.phone} onChange={e => setNewEnq(p => ({ ...p, phone: e.target.value }))} className="input" /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email"><input value={newEnq.email} onChange={e => setNewEnq(p => ({ ...p, email: e.target.value }))} className="input" /></Field>
            <Field label="Company"><input value={newEnq.company} onChange={e => setNewEnq(p => ({ ...p, company: e.target.value }))} className="input" /></Field>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Items</label>
            {newEnq.items.map((item, i) => (
              <div key={i} className="grid grid-cols-3 gap-2 mb-2">
                <input value={item.productName} onChange={e => setNewEnq(p => { const items = [...p.items]; items[i] = { ...items[i], productName: e.target.value }; return { ...p, items }; })} placeholder="Product" className="input col-span-2 text-sm" />
                <input value={item.quantity} onChange={e => setNewEnq(p => { const items = [...p.items]; items[i] = { ...items[i], quantity: e.target.value }; return { ...p, items }; })} placeholder="Qty" className="input text-sm" />
              </div>
            ))}
            <button onClick={() => setNewEnq(p => ({ ...p, items: [...p.items, { productName: '', quantity: '', unit: 'pcs', notes: '' }] }))} className="text-sm text-emerald-600 hover:underline">+ Add item</button>
          </div>
          <Field label="Message"><textarea value={newEnq.message} onChange={e => setNewEnq(p => ({ ...p, message: e.target.value }))} className="input h-20 resize-none text-sm" /></Field>
          <div className="flex gap-2 pt-2">
            <button onClick={saveNew} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : 'Create Enquiry'}</button>
            <button onClick={() => setAddOpen(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
