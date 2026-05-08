import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Drawer, Field, Empty, Table, StatusBadge, Pagination, Confirm } from '../../components/ui';
import { Calendar } from 'lucide-react';

const EMPTY = { customerId: '', service: '', staffName: '', date: '', duration: 60, price: '', notes: '', status: 'scheduled' };

export default function Appointments() {
  const [apts, setApts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filterStatus, setFilterStatus] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([api.get('/appointments', { params: { page, limit: 15, ...(filterStatus && { status: filterStatus }) } }), api.get('/customers', { params: { limit: 200 } })]);
      setApts(aRes.data.appointments); setPages(aRes.data.pages); setTotal(aRes.data.total);
      setCustomers(cRes.data.customers);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [page, filterStatus]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setDrawerOpen(true); };
  const openEdit = (a) => { setEditing(a); setForm({ customerId: a.customerId, service: a.service, staffName: a.staffName || '', date: new Date(a.date).toISOString().slice(0,16), duration: a.duration, price: a.price, notes: a.notes || '', status: a.status }); setDrawerOpen(true); };

  const save = async () => {
    if (!form.customerId || !form.service || !form.date) return toast.error('Customer, service and date required');
    setSaving(true);
    try {
      if (editing) { await api.put(`/appointments/${editing.id}`, form); toast.success('Appointment updated'); }
      else { await api.post('/appointments', form); toast.success('Appointment booked! WhatsApp confirmation sent.'); }
      setDrawerOpen(false); load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const del = async (id) => {
    try { await api.delete(`/appointments/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const statusColors = { scheduled: 'badge-blue', completed: 'badge-green', cancelled: 'badge-red', 'no-show': 'badge-gray' };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Appointments</h1><p className="text-sm text-gray-400">{total} total</p></div>
        <button className="btn-primary" onClick={openNew}>+ Book Appointment</button>
      </div>
      <div className="flex gap-3">
        <select className="input max-w-48" value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          {['scheduled','completed','cancelled','no-show'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="card">
        <Table loading={loading} headers={['Service', 'Customer', 'Date & Time', 'Duration', 'Staff', 'Price', 'Status', 'Actions']}>
          {apts.length === 0 && !loading ? (
            <tr><td colSpan={8}><Empty icon={Calendar} title="No appointments" desc="Book appointments for your customers" action={<button className="btn-primary" onClick={openNew}>+ Book Now</button>} /></td></tr>
          ) : apts.map(a => (
            <tr key={a.id} className="table-row">
              <td className="py-3 pr-4 text-sm font-medium text-gray-900">{a.service}</td>
              <td className="py-3 pr-4 text-sm text-gray-700">{a.customer?.name || a.customer?.phone}</td>
              <td className="py-3 pr-4 text-sm text-gray-700">{new Date(a.date).toLocaleString()}</td>
              <td className="py-3 pr-4 text-sm text-gray-600">{a.duration} min</td>
              <td className="py-3 pr-4 text-sm text-gray-600">{a.staffName || '—'}</td>
              <td className="py-3 pr-4 text-sm font-medium">₹{a.price}</td>
              <td className="py-3 pr-4"><span className={`badge ${statusColors[a.status] || 'badge-gray'}`}>{a.status}</span></td>
              <td className="py-3">
                <div className="flex gap-1.5">
                  <button className="btn-ghost text-xs px-2 py-1" onClick={() => openEdit(a)}>Edit</button>
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500" onClick={() => setConfirm({ id: a.id })}>Del</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} pages={pages} onChange={setPage} />
      </div>
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Appointment' : 'Book Appointment'}
        footer={<><button className="btn-secondary flex-1" onClick={() => setDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={save} disabled={saving}>{saving ? 'Saving...' : editing ? 'Update' : 'Book'}</button></>}>
        <Field label="Customer" required>
          <select className="input" value={form.customerId} onChange={e => setForm(f => ({ ...f, customerId: e.target.value }))}>
            <option value="">Select customer...</option>
            {customers.map(c => <option key={c.id} value={c.id}>{c.name || c.phone}</option>)}
          </select>
        </Field>
        <Field label="Service" required><input className="input" value={form.service} onChange={e => setForm(f => ({ ...f, service: e.target.value }))} placeholder="e.g. Hair Cut, Facial, Consultation" /></Field>
        <Field label="Date & Time" required><input className="input" type="datetime-local" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duration (mins)"><input className="input" type="number" value={form.duration} onChange={e => setForm(f => ({ ...f, duration: e.target.value }))} /></Field>
          <Field label="Price (₹)"><input className="input" type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} /></Field>
        </div>
        <Field label="Staff Name"><input className="input" value={form.staffName} onChange={e => setForm(f => ({ ...f, staffName: e.target.value }))} placeholder="Assigned staff member" /></Field>
        {editing && (
          <Field label="Status">
            <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
              {['scheduled','completed','cancelled','no-show'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notes"><textarea className="input resize-none h-20" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Special instructions..." /></Field>
        {!editing && <div className="bg-emerald-50 rounded-xl p-3 text-xs text-emerald-700">✅ Customer will receive a WhatsApp confirmation automatically</div>}
      </Drawer>
      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => del(confirm.id)} title="Delete Appointment" message="Delete this appointment?" danger />
    </div>
  );
}
