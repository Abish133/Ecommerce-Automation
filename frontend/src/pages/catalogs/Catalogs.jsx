import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Plus, BookOpen, Share2, Eye, Copy, Check, Edit2, Trash2, Package, ExternalLink } from 'lucide-react';
import { Drawer, Field, Spinner, Empty, Confirm } from '../../components/ui';

export default function Catalogs() {
  const [catalogs, setCatalogs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', isPublic: true });
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [copied, setCopied] = useState(null);

  const baseUrl = window.location.origin;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, prodRes] = await Promise.all([api.get('/ecommerce/catalogs'), api.get('/products', { params: { limit: 200 } })]);
      setCatalogs(catRes.data);
      setProducts(prodRes.data.products);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form.name) return toast.error('Name required');
    setSaving(true);
    try {
      if (editing) await api.put(`/ecommerce/catalogs/${editing.id}`, form);
      else await api.post('/ecommerce/catalogs', form);
      toast.success(editing ? 'Catalog updated' : 'Catalog created');
      setDrawerOpen(false); load();
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const del = async (id) => {
    try { await api.delete(`/ecommerce/catalogs/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const copyLink = (token) => {
    const url = `${baseUrl}/catalog/${token}`;
    navigator.clipboard.writeText(url);
    setCopied(token);
    setTimeout(() => setCopied(null), 1500);
    toast.success('Catalog link copied!');
  };

  const shareCatalog = (catalog) => {
    const url = `${baseUrl}/catalog/${catalog.shareToken}`;
    if (navigator.share) {
      navigator.share({ title: catalog.name, text: `Browse our products: ${catalog.name}`, url });
    } else {
      copyLink(catalog.shareToken);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Product Catalogs</h1>
          <p className="text-sm text-gray-500 mt-0.5">Shareable catalogs for WhatsApp & social media</p>
        </div>
        <button onClick={() => { setEditing(null); setForm({ name: '', description: '', isPublic: true }); setDrawerOpen(true); }} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Catalog
        </button>
      </div>

      {/* Info banner */}
      <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mb-6 flex items-start gap-3">
        <BookOpen size={18} className="text-emerald-600 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-medium text-emerald-800">Share your catalog link via WhatsApp</p>
          <p className="text-xs text-emerald-600 mt-0.5">Each catalog has a unique shareable link. Share it with customers or set it as your WhatsApp Business catalog. Customers can browse and order directly.</p>
        </div>
      </div>

      {loading ? <div className="flex justify-center py-12"><Spinner /></div> : catalogs.length === 0 ? (
        <Empty message="No catalogs yet" description="Create a catalog to share your products via WhatsApp" action={<button onClick={() => setDrawerOpen(true)} className="btn-primary mt-3">Create Catalog</button>} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {catalogs.map(catalog => {
            const catProds = products.filter(p => p.catalogId === catalog.id);
            const catalogUrl = `${baseUrl}/catalog/${catalog.shareToken}`;
            return (
              <div key={catalog.id} className="bg-white rounded-2xl border border-gray-100 p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900">{catalog.name}</h3>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${catalog.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                        {catalog.isActive ? 'Active' : 'Inactive'}
                      </span>
                      {catalog.isPublic && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">Public</span>}
                    </div>
                    {catalog.description && <p className="text-xs text-gray-500 mt-1">{catalog.description}</p>}
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing(catalog); setForm({ name: catalog.name, description: catalog.description || '', isPublic: catalog.isPublic }); setDrawerOpen(true); }} className="btn-icon text-blue-500"><Edit2 size={14} /></button>
                    <button onClick={() => setConfirm({ id: catalog.id })} className="btn-icon text-red-400"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500 mb-4">
                  <span className="flex items-center gap-1"><Package size={13} /> {catProds.length} products</span>
                  <span className="flex items-center gap-1"><Eye size={13} /> {catalog.viewCount} views</span>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5 mb-3">
                  <div className="text-xs text-gray-400 mb-1">Catalog Link</div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600 flex-1 truncate">{catalogUrl}</span>
                    <button onClick={() => copyLink(catalog.shareToken)} className="btn-icon flex-shrink-0">
                      {copied === catalog.shareToken ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} className="text-gray-400" />}
                    </button>
                    <a href={catalogUrl} target="_blank" rel="noopener noreferrer" className="btn-icon flex-shrink-0">
                      <ExternalLink size={13} className="text-blue-400" />
                    </a>
                  </div>
                </div>
                <button onClick={() => shareCatalog(catalog)} className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white text-sm font-medium py-2 rounded-lg hover:bg-emerald-700 transition-colors">
                  <Share2 size={14} /> Share Catalog
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Products not in any catalog */}
      {products.filter(p => !p.catalogId).length > 0 && (
        <div className="mt-6 bg-amber-50 border border-amber-100 rounded-xl p-4">
          <p className="text-sm font-medium text-amber-800">{products.filter(p => !p.catalogId).length} products not assigned to any catalog</p>
          <p className="text-xs text-amber-600 mt-0.5">Go to Products and assign them to a catalog to include them in shares.</p>
        </div>
      )}

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Catalog' : 'New Catalog'}>
        <div className="space-y-4">
          <Field label="Catalog Name *">
            <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Summer Collection 2026" className="input" />
          </Field>
          <Field label="Description">
            <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Brief description of this catalog" className="input h-20 resize-none" />
          </Field>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="cat-public" checked={form.isPublic} onChange={e => setForm(p => ({ ...p, isPublic: e.target.checked }))} className="rounded" />
            <label htmlFor="cat-public" className="text-sm text-gray-700">Public (anyone with link can view)</label>
          </div>
          <div className="flex gap-2 pt-2">
            <button onClick={save} disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : editing ? 'Update' : 'Create Catalog'}</button>
            <button onClick={() => setDrawerOpen(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      </Drawer>

      <Confirm open={!!confirm} title="Delete Catalog" message="Products won't be deleted but will be unassigned from this catalog." onConfirm={() => { del(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />
    </div>
  );
}
