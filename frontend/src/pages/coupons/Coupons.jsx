import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Plus, Tag, Copy, Trash2, Edit2, Check, X, Calendar, Users } from 'lucide-react';
import { Drawer, Field, Spinner, Empty, Confirm } from '../../components/ui';

const EMPTY = { code: '', type: 'percentage', value: '', minOrderAmount: '', maxDiscount: '', usageLimit: '', perCustomerLimit: '1', validTill: '', isActive: true, applicableTo: 'all' };

const TYPE_LABELS = { percentage: '% Off', fixed: 'Fixed ₹', free_shipping: 'Free Shipping', buy_x_get_y: 'Buy X Get Y' };

export default function Coupons() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [copied, setCopied] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/ecommerce/coupons');
      setCoupons(res.data);
    } catch { toast.error('Failed to load coupons'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setDrawerOpen(true); };
  const openEdit = (c) => {
    setEditing(c);
    setForm({ code: c.code, type: c.type, value: c.value, minOrderAmount: c.minOrderAmount || '', maxDiscount: c.maxDiscount || '', usageLimit: c.usageLimit || '', perCustomerLimit: c.perCustomerLimit, validTill: c.validTill ? c.validTill.split('T')[0] : '', isActive: c.isActive, applicableTo: c.applicableTo });
    setDrawerOpen(true);
  };

  const save = async () => {
    if (!form.code || !form.value || !form.validTill) return toast.error('Code, value, valid till required');
    setSaving(true);
    try {
      if (editing) await api.put(`/ecommerce/coupons/${editing.id}`, form);
      else await api.post('/ecommerce/coupons', form);
      toast.success(editing ? 'Coupon updated' : 'Coupon created');
      setDrawerOpen(false); load();
    } catch (e) { toast.error(e.error || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const deactivate = async (id) => {
    try { await api.delete(`/ecommerce/coupons/${id}`); toast.success('Coupon deactivated'); load(); }
    catch { toast.error('Failed'); }
  };

  const copyCoupon = (code) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 1500);
    toast.success(`Copied: ${code}`);
  };

  const now = new Date();
  const active = coupons.filter(c => c.isActive && new Date(c.validTill) > now);
  const expired = coupons.filter(c => !c.isActive || new Date(c.validTill) <= now);

  const f = form;
  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Coupons & Discounts</h1>
          <p className="text-sm text-gray-500 mt-0.5">{active.length} active • {expired.length} expired</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2"><Plus size={16} /> New Coupon</button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Active Coupons', value: active.length, color: 'bg-emerald-50 text-emerald-700' },
          { label: 'Total Usage', value: coupons.reduce((s, c) => s + (c.usedCount || 0), 0), color: 'bg-blue-50 text-blue-700' },
          { label: 'Expired', value: expired.length, color: 'bg-gray-50 text-gray-600' },
          { label: 'Free Shipping', value: coupons.filter(c => c.type === 'free_shipping').length, color: 'bg-purple-50 text-purple-700' },
        ].map(s => (
          <div key={s.label} className={`${s.color} rounded-xl p-3`}>
            <div className="text-2xl font-bold">{s.value}</div>
            <div className="text-xs font-medium mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {loading ? <div className="flex justify-center py-12"><Spinner /></div> : coupons.length === 0 ? (
        <Empty message="No coupons yet" description="Create your first coupon to offer discounts to customers" action={<button onClick={openNew} className="btn-primary mt-3">Create Coupon</button>} />
      ) : (
        <div className="space-y-3">
          {coupons.map(coupon => {
            const expired = !coupon.isActive || new Date(coupon.validTill) <= now;
            const usagePct = coupon.usageLimit ? Math.round((coupon.usedCount / coupon.usageLimit) * 100) : null;
            return (
              <div key={coupon.id} className={`bg-white rounded-2xl border p-5 ${expired ? 'border-gray-100 opacity-60' : 'border-gray-100'}`}>
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-lg text-gray-900 tracking-wider font-mono">{coupon.code}</span>
                      <button onClick={() => copyCoupon(coupon.code)} className="btn-icon text-gray-400">
                        {copied === coupon.code ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        coupon.type === 'percentage' ? 'bg-amber-100 text-amber-700' :
                        coupon.type === 'fixed' ? 'bg-blue-100 text-blue-700' :
                        coupon.type === 'free_shipping' ? 'bg-emerald-100 text-emerald-700' : 'bg-purple-100 text-purple-700'
                      }`}>{TYPE_LABELS[coupon.type]}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${expired ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-700'}`}>
                        {expired ? 'Expired' : 'Active'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
                      {coupon.type === 'percentage' && <span>💰 {coupon.value}% off{coupon.maxDiscount ? ` (max ₹${coupon.maxDiscount})` : ''}</span>}
                      {coupon.type === 'fixed' && <span>💰 ₹{coupon.value} off</span>}
                      {coupon.type === 'free_shipping' && <span>🚚 Free shipping</span>}
                      {coupon.minOrderAmount > 0 && <span>Min: ₹{coupon.minOrderAmount}</span>}
                      <span className="flex items-center gap-1"><Calendar size={12} /> Till {new Date(coupon.validTill).toLocaleDateString('en-IN')}</span>
                      <span className="flex items-center gap-1"><Users size={12} /> {coupon.usedCount} used{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}</span>
                      <span>Per customer: {coupon.perCustomerLimit}×</span>
                    </div>
                    {usagePct !== null && (
                      <div className="mt-2">
                        <div className="flex justify-between text-xs text-gray-400 mb-1"><span>Usage</span><span>{usagePct}%</span></div>
                        <div className="h-1.5 bg-gray-100 rounded-full"><div className="h-1.5 bg-emerald-400 rounded-full" style={{ width: `${usagePct}%` }} /></div>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(coupon)} className="btn-icon text-blue-500"><Edit2 size={15} /></button>
                    {!expired && <button onClick={() => setConfirm({ id: coupon.id })} className="btn-icon text-red-400"><Trash2 size={15} /></button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Coupon' : 'New Coupon'}>
        <div className="space-y-4">
          <Field label="Coupon Code *">
            <input value={f.code} onChange={e => set('code', e.target.value.toUpperCase())} placeholder="e.g. SAVE20" className="input font-mono tracking-wider" disabled={!!editing} />
          </Field>
          <Field label="Discount Type *">
            <select value={f.type} onChange={e => set('type', e.target.value)} className="input">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₹)</option>
              <option value="free_shipping">Free Shipping</option>
            </select>
          </Field>
          {f.type !== 'free_shipping' && (
            <Field label={f.type === 'percentage' ? 'Discount %' : 'Discount Amount (₹)'}>
              <input type="number" value={f.value} onChange={e => set('value', e.target.value)} placeholder={f.type === 'percentage' ? '10' : '500'} className="input" />
            </Field>
          )}
          {f.type === 'percentage' && (
            <Field label="Max Discount Cap (₹)" hint="Leave blank for unlimited">
              <input type="number" value={f.maxDiscount} onChange={e => set('maxDiscount', e.target.value)} placeholder="Optional cap" className="input" />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min Order Amount (₹)">
              <input type="number" value={f.minOrderAmount} onChange={e => set('minOrderAmount', e.target.value)} placeholder="0" className="input" />
            </Field>
            <Field label="Usage Limit" hint="Blank = unlimited">
              <input type="number" value={f.usageLimit} onChange={e => set('usageLimit', e.target.value)} placeholder="Unlimited" className="input" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Per Customer Limit">
              <input type="number" value={f.perCustomerLimit} onChange={e => set('perCustomerLimit', e.target.value)} className="input" />
            </Field>
            <Field label="Valid Till *">
              <input type="date" value={f.validTill} onChange={e => set('validTill', e.target.value)} className="input" />
            </Field>
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="coupon-active" checked={f.isActive} onChange={e => set('isActive', e.target.checked)} className="rounded" />
            <label htmlFor="coupon-active" className="text-sm text-gray-700">Active</label>
          </div>
          <div className="flex gap-2 pt-2">
            <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : editing ? 'Update Coupon' : 'Create Coupon'}</button>
            <button onClick={() => setDrawerOpen(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      </Drawer>

      <Confirm open={!!confirm} title="Deactivate Coupon" message="This will deactivate the coupon. Existing orders using it won't be affected." onConfirm={() => { deactivate(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />
    </div>
  );
}
