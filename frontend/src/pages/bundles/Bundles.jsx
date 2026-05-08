import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Plus, Gift, Package, Edit2, Trash2 } from 'lucide-react';
import { Drawer, Field, Spinner, Empty, Confirm } from '../../components/ui';

export default function Bundles() {
  const [bundles, setBundles] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', price: '', comparePrice: '', stock: '', isActive: true, items: [{ productId: '', quantity: 1 }] });
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, pRes] = await Promise.all([api.get('/ecommerce/bundles'), api.get('/products', { params: { limit: 500 } })]);
      setBundles(bRes.data);
      setProducts(pRes.data.products);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm({ name: '', description: '', price: '', comparePrice: '', stock: '', isActive: true, items: [{ productId: '', quantity: 1 }] }); setDrawerOpen(true); };
  const openEdit = (b) => {
    setEditing(b);
    setForm({ name: b.name, description: b.description || '', price: b.price, comparePrice: b.comparePrice || '', stock: b.stock, isActive: b.isActive, items: b.items?.map(i => ({ productId: i.productId, quantity: i.quantity })) || [] });
    setDrawerOpen(true);
  };

  const save = async () => {
    if (!form.name || !form.price || form.items.filter(i => i.productId).length === 0) return toast.error('Name, price and at least one item required');
    setSaving(true);
    try {
      const payload = { ...form, price: Number(form.price), comparePrice: form.comparePrice ? Number(form.comparePrice) : null, stock: Number(form.stock || 0), items: form.items.filter(i => i.productId) };
      if (editing) await api.put(`/ecommerce/bundles/${editing.id}`, payload);
      else await api.post('/ecommerce/bundles', payload);
      toast.success(editing ? 'Bundle updated' : 'Bundle created');
      setDrawerOpen(false); load();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const addItem = () => setForm(p => ({ ...p, items: [...p.items, { productId: '', quantity: 1 }] }));
  const removeItem = (i) => setForm(p => ({ ...p, items: p.items.filter((_, idx) => idx !== i) }));
  const setItem = (i, key, val) => setForm(p => { const items = [...p.items]; items[i] = { ...items[i], [key]: val }; return { ...p, items }; });

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Product Bundles</h1>
          <p className="text-sm text-gray-500 mt-0.5">Group products together for combo deals</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2"><Plus size={16} /> New Bundle</button>
      </div>

      {loading ? <div className="flex justify-center py-12"><Spinner /></div> : bundles.length === 0 ? (
        <Empty message="No bundles yet" description="Create product bundles to offer combo deals and increase order value" action={<button onClick={openNew} className="btn-primary mt-3">Create Bundle</button>} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bundles.map(bundle => {
            const saving = bundle.comparePrice ? Math.round(bundle.comparePrice - bundle.price) : null;
            const savePct = saving ? Math.round((saving / bundle.comparePrice) * 100) : null;
            return (
              <div key={bundle.id} className={`bg-white rounded-2xl border p-5 ${!bundle.isActive ? 'border-gray-100 opacity-60' : 'border-gray-100'}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center"><Gift size={18} className="text-purple-600" /></div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{bundle.name}</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-gray-900">₹{bundle.price.toLocaleString()}</span>
                        {bundle.comparePrice && <span className="text-sm text-gray-400 line-through">₹{bundle.comparePrice.toLocaleString()}</span>}
                        {savePct && <span className="text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">{savePct}% off</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(bundle)} className="btn-icon text-blue-500"><Edit2 size={14} /></button>
                    <button onClick={() => setConfirm({ id: bundle.id })} className="btn-icon text-red-400"><Trash2 size={14} /></button>
                  </div>
                </div>
                {bundle.description && <p className="text-sm text-gray-500 mb-3">{bundle.description}</p>}
                <div>
                  <div className="text-xs font-medium text-gray-400 mb-1.5">INCLUDES ({bundle.items?.length} items)</div>
                  <div className="space-y-1">
                    {bundle.items?.map((item, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <Package size={12} className="text-gray-300" />
                        <span className="text-gray-700">{item.product?.name || 'Product'}</span>
                        {item.quantity > 1 && <span className="text-gray-400">×{item.quantity}</span>}
                        <span className="text-gray-400 ml-auto">₹{item.product?.price?.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-500">
                  <span>Stock: {bundle.stock}</span>
                  <span className={`px-2 py-0.5 rounded-full ${bundle.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{bundle.isActive ? 'Active' : 'Inactive'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Bundle' : 'New Bundle'} wide>
        <div className="space-y-4">
          <Field label="Bundle Name *"><input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="input" /></Field>
          <Field label="Description"><textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className="input h-16 resize-none text-sm" /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Bundle Price *"><input type="number" value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} className="input" /></Field>
            <Field label="Compare Price"><input type="number" value={form.comparePrice} onChange={e => setForm(p => ({ ...p, comparePrice: e.target.value }))} className="input" /></Field>
            <Field label="Stock"><input type="number" value={form.stock} onChange={e => setForm(p => ({ ...p, stock: e.target.value }))} className="input" /></Field>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Bundle Items *</label>
              <button onClick={addItem} className="text-xs text-emerald-600 hover:underline flex items-center gap-1"><Plus size={12} /> Add Item</button>
            </div>
            {form.items.map((item, i) => (
              <div key={i} className="flex gap-2 mb-2">
                <select value={item.productId} onChange={e => setItem(i, 'productId', e.target.value)} className="input flex-1 text-sm">
                  <option value="">Select product…</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name} — ₹{p.price}</option>)}
                </select>
                <input type="number" value={item.quantity} onChange={e => setItem(i, 'quantity', Number(e.target.value))} className="input w-16 text-sm" min="1" placeholder="Qty" />
                {form.items.length > 1 && <button onClick={() => removeItem(i)} className="btn-icon text-red-400"><Trash2 size={14} /></button>}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="bundle-active" checked={form.isActive} onChange={e => setForm(p => ({ ...p, isActive: e.target.checked }))} className="rounded" />
            <label htmlFor="bundle-active" className="text-sm text-gray-700">Active</label>
          </div>
          <div className="flex gap-2 pt-2">
            <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : editing ? 'Update Bundle' : 'Create Bundle'}</button>
            <button onClick={() => setDrawerOpen(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      </Drawer>

      <Confirm open={!!confirm} title="Delete Bundle" message="This will delete the bundle." onConfirm={() => { api.put(`/ecommerce/bundles/${confirm.id}`, { isActive: false }).then(() => { toast.success('Bundle deactivated'); load(); setConfirm(null); }); }} onCancel={() => setConfirm(null)} />
    </div>
  );
}
