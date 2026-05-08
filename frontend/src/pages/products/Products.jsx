import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Drawer, Field, Empty, Spinner, Table, Confirm, Pagination } from '../../components/ui';
import { Package, Upload, Plus, Search, Camera, BarChart3, Tag, History, AlertTriangle, PackagePlus, Star, Images, BookOpen, Gift } from 'lucide-react';
import useAuthStore from '../../store/authStore';

const EMPTY_FORM = { name: '', description: '', shortDesc: '', price: '', comparePrice: '', costPrice: '', sku: '', barcode: '', stock: '', lowStockAlert: '5', productTypeId: '', attributes: {}, notes: '', isFeatured: false, tags: '', catalogId: '', weight: '', hsn: '' };

export default function Products() {
  const { plan, hasFeature } = useAuthStore();
  const [products, setProducts] = useState([]);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [typeDrawerOpen, setTypeDrawerOpen] = useState(false);
  const [bulkDrawerOpen, setBulkDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkTypeId, setBulkTypeId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [typeForm, setTypeForm] = useState({ name: '', icon: 'Package', attributes: [] });
  const [lowStockFilter, setLowStockFilter] = useState(false);
  const [stockLogOpen, setStockLogOpen] = useState(false);
  const [stockLogProduct, setStockLogProduct] = useState(null);
  const [stockLogs, setStockLogs] = useState([]);
  const [stockLogLoading, setStockLogLoading] = useState(false);
  const [restockValue, setRestockValue] = useState('');
  const [restockNote, setRestockNote] = useState('');
  const [draggedCategory, setDraggedCategory] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15, ...(search && { search }), ...(filterType && { productTypeId: filterType }), ...(lowStockFilter && { lowStock: 'true' }) };
      const [pRes, tRes] = await Promise.all([api.get('/products', { params }), api.get('/products/types')]);
      setProducts(pRes.data.products);
      setPages(pRes.data.pages);
      setTotal(pRes.data.total);
      setTypes(tRes.data);
    } catch (e) { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  }, [page, search, filterType, lowStockFilter]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(EMPTY_FORM); setImageFile(null); setImagePreview(null); setDrawerOpen(true); };
  const openEdit = (p) => { setEditing(p); setForm({ name: p.name, description: p.description || '', price: p.price, comparePrice: p.comparePrice || '', sku: p.sku || '', stock: p.stock, lowStockAlert: p.lowStockAlert || 5, productTypeId: p.productTypeId, attributes: p.attributes || {} }); setImagePreview(p.image); setImageFile(null); setDrawerOpen(true); };

  const handleImage = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) { toast.error('Max 10MB'); return; }
    setImageFile(f);
    setImagePreview(URL.createObjectURL(f));
  };

  const save = async () => {
    if (!form.name || !form.price || !form.productTypeId) return toast.error('Name, price and type required');
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (k === 'attributes') fd.append(k, JSON.stringify(v)); else if (v !== '') fd.append(k, v); });
      if (imageFile) fd.append('image', imageFile);
      if (editing) { await api.put(`/products/${editing.id}`, fd); toast.success('Product updated'); }
      else { await api.post('/products', fd); toast.success('Product created'); }
      setDrawerOpen(false); load();
    } catch (e) { toast.error(e.error || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const del = async (id) => {
    try { await api.delete(`/products/${id}`); toast.success('Deleted'); load(); }
    catch (e) { toast.error(e.error || 'Failed to delete'); }
  };

  const toggleActive = async (p) => {
    try {
      await api.put(`/products/${p.id}`, { isActive: !p.isActive });
      toast.success(p.isActive ? 'Product hidden' : 'Product active');
      load();
    } catch { toast.error('Failed'); }
  };

  const handleBulkUpload = async () => {
    if (!bulkFile || !bulkTypeId) return toast.error('Select file and product type');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', bulkFile);
      fd.append('productTypeId', bulkTypeId);
      const { data } = await api.post('/products/bulk-upload', fd);
      toast.success(`${data.total} products uploaded!`);
      setBulkDrawerOpen(false); setBulkFile(null); load();
    } catch (e) { toast.error(e.error || 'Upload failed'); }
    finally { setUploading(false); }
  };

  const saveType = async () => {
    if (!typeForm.name) return toast.error('Type name required');
    try {
      await api.post('/products/types', typeForm);
      toast.success('Product type created');
      setTypeDrawerOpen(false);
      setTypeForm({ name: '', icon: 'Package', attributes: [], sortOrder: 0 });
      load();
    } catch { toast.error('Failed'); }
  };

  const addAttr = () => setTypeForm(f => ({ ...f, attributes: [...f.attributes, { name: '', type: 'text', options: [], required: false }] }));
  const updateAttr = (i, key, val) => setTypeForm(f => { const a = [...f.attributes]; a[i] = { ...a[i], [key]: val }; return { ...f, attributes: a }; });
  const removeAttr = (i) => setTypeForm(f => ({ ...f, attributes: f.attributes.filter((_, idx) => idx !== i) }));

  const currentType = types.find(t => t.id === form.productTypeId);

  const openStockLog = async (p) => {
    setStockLogProduct(p);
    setStockLogOpen(true);
    setStockLogLoading(true);
    setRestockValue('');
    setRestockNote('');
    try {
      const { data } = await api.get(`/products/${p.id}/stock-log`);
      setStockLogs(data);
    } catch { toast.error('Failed to load stock log'); }
    finally { setStockLogLoading(false); }
  };

  const quickRestock = async (p, amount, notes) => {
    if (!amount || amount <= 0) return toast.error('Enter valid quantity');
    try {
      await api.put(`/products/${p.id}`, { stock: p.stock + Number(amount), notes });
      toast.success(`Restocked ${amount} units`);
      setRestockNote('');
      setRestockValue('');
      load();
      if (stockLogOpen && stockLogProduct?.id === p.id) openStockLog({ ...p, stock: p.stock + Number(amount) });
    } catch { toast.error('Failed to restock'); }
  };

  const moveCategoryOrder = async (type, direction) => {
    const sorted = [...types].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const idx = sorted.findIndex(t => t.id === type.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const swapWith = sorted[swapIdx];
    await Promise.all([
      api.put(`/products/types/${type.id}`, { sortOrder: swapWith.sortOrder || swapIdx }),
      api.put(`/products/types/${swapWith.id}`, { sortOrder: type.sortOrder || idx }),
    ]);
    load();
  };

  const handleCategoryDragStart = (e, category) => {
    setDraggedCategory(category);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCategoryDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleCategoryDrop = async (e, targetCategory) => {
    e.preventDefault();
    if (!draggedCategory || draggedCategory.id === targetCategory.id) return;
    
    const sorted = [...types].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const dragIdx = sorted.findIndex(t => t.id === draggedCategory.id);
    const dropIdx = sorted.findIndex(t => t.id === targetCategory.id);
    
    sorted.splice(dragIdx, 1);
    sorted.splice(dropIdx, 0, draggedCategory);
    
    setDraggedCategory(null);
    
    try {
      await Promise.all(sorted.map((cat, idx) => 
        api.put(`/products/types/${cat.id}`, { sortOrder: idx })
      ));
      toast.success('Category order updated');
      load();
    } catch { toast.error('Failed to update order'); load(); }
  };

  const STOCK_TYPE_LABELS = {
    order_deduct: { label: 'Order Deduction', color: 'text-red-600', bg: 'bg-red-50' },
    order_cancel_restock: { label: 'Cancel Restock', color: 'text-emerald-600', bg: 'bg-emerald-50' },
    return_restock: { label: 'Return Restock', color: 'text-orange-600', bg: 'bg-orange-50' },
    manual_adjust: { label: 'Manual Adjust', color: 'text-blue-600', bg: 'bg-blue-50' },
    bulk_upload: { label: 'Bulk Upload', color: 'text-purple-600', bg: 'bg-purple-50' },
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Products</h1>
          <p className="text-sm text-gray-400">{total} products · {types.length} categories</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-xs" onClick={() => setTypeDrawerOpen(true)}>+ New Category</button>
          {hasFeature('bulk_upload') && <button className="btn-secondary text-xs flex items-center gap-1.5" onClick={() => setBulkDrawerOpen(true)}><Upload size={14} /> Bulk Upload</button>}
          <button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> Add Product</button>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap items-center">
        <input className="input max-w-xs" placeholder="Search products..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select className="input max-w-xs" value={filterType} onChange={e => { setFilterType(e.target.value); setPage(1); }}>
          <option value="">All Categories</option>
          {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button onClick={() => { setLowStockFilter(!lowStockFilter); setPage(1); }}
          className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border font-medium transition-colors ${lowStockFilter ? 'bg-amber-50 border-amber-300 text-amber-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
          <AlertTriangle size={13} /> Low Stock
        </button>
        {(filterType || lowStockFilter) && <button onClick={() => { setFilterType(''); setLowStockFilter(false); }} className="btn-ghost text-xs px-2">Clear Filters</button>}
      </div>

      {/* Category Order */}
      {types.length > 1 && (
        <div className="space-y-2">
          <span className="text-xs text-gray-400 font-medium">WhatsApp menu order (drag to reorder):</span>
          <div className="flex items-center gap-2 flex-wrap">
            {[...types].sort((a,b) => (a.sortOrder||0)-(b.sortOrder||0)).map((t, i) => (
              <div 
                key={t.id} 
                className={`flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 cursor-grab active:cursor-grabbing hover:bg-blue-50 transition-all ${draggedCategory?.id === t.id ? 'opacity-50' : ''}`}
                draggable
                onDragStart={(e) => handleCategoryDragStart(e, t)}
                onDragOver={handleCategoryDragOver}
                onDrop={(e) => handleCategoryDrop(e, t)}
              >
                <span className="text-xs text-gray-500 w-5 text-center font-bold">{i+1}</span>
                <span className="text-sm text-gray-700">{t.icon} {t.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        {filterType && (
          <div className="mb-3 flex items-center gap-2 text-sm bg-blue-50 border border-blue-200 rounded-lg p-3">
            <span className="text-blue-700">✋ Drag & drop products to reorder them in the WhatsApp menu</span>
          </div>
        )}
        <Table loading={loading} headers={['Product', 'Category', 'Price', 'Stock', 'Status', 'Actions']}>
          {products.length === 0 && !loading ? (
            <tr><td colSpan={6}><Empty icon={Package} title="No products yet" desc="Add your first product to start selling" action={<button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> Add Product</button>} /></td></tr>
          ) : products.map(p => (
            <tr key={p.id} className="table-row">
              <td className="py-3 pr-4">
                <div className="flex items-center gap-3">
                  {p.image ? <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-gray-100" /> : <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center"><Package size={20} className="text-gray-300" /></div>}
                  <div>
                    <p className="text-sm font-medium text-gray-900">{p.name}</p>
                    {p.sku && <p className="text-xs text-gray-400">SKU: {p.sku}</p>}
                  </div>
                </div>
              </td>
              <td className="py-3 pr-4 text-sm text-gray-600">{p.productType?.name}</td>
              <td className="py-3 pr-4">
                <p className="text-sm font-medium">₹{p.price}</p>
                {p.comparePrice && <p className="text-xs text-gray-400 line-through">₹{p.comparePrice}</p>}
              </td>
              <td className="py-3 pr-4">
                <span className={`text-sm font-medium ${p.stock === 0 ? 'text-red-500' : p.stock <= 5 ? 'text-amber-500' : 'text-gray-700'}`}>{p.stock}</span>
                {p.stock === 0 && <span className="ml-1 text-xs text-red-400">Out</span>}
                {p.stock > 0 && p.stock <= 5 && <span className="ml-1 text-xs text-amber-400">Low</span>}
              </td>
              <td className="py-3 pr-4">
                <button onClick={() => toggleActive(p)} className={`badge cursor-pointer hover:opacity-80 ${p.isActive ? 'badge-green' : 'badge-gray'}`}>{p.isActive ? 'Active' : 'Hidden'}</button>
              </td>
              <td className="py-3">
                <div className="flex gap-1">
                  <button className="btn-ghost text-xs px-2 py-1" onClick={() => openEdit(p)}>Edit</button>
                  <button className="btn-ghost text-xs px-2 py-1 flex items-center gap-1" onClick={() => openStockLog(p)}><History size={11} /> Log</button>
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500 hover:bg-red-50" onClick={() => setConfirm({ id: p.id, name: p.name })}>Del</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} pages={pages} onChange={setPage} />
      </div>

      {/* Product Drawer */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={editing ? 'Edit Product' : 'Add Product'}
        footer={<><button className="btn-secondary flex-1" onClick={() => setDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></>}>
        <Field label="Category" required>
          <select className="input" value={form.productTypeId} onChange={e => setForm(f => ({ ...f, productTypeId: e.target.value, attributes: {} }))}>
            <option value="">Select category...</option>
            {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Product Name" required>
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Premium Cotton Shirt" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)" required>
            <input className="input" type="number" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="0.00" />
          </Field>
          <Field label="Compare Price (₹)" hint="Original price for strike-through">
            <input className="input" type="number" value={form.comparePrice} onChange={e => setForm(f => ({ ...f, comparePrice: e.target.value }))} placeholder="0.00" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stock Quantity" required>
            <input className="input" type="number" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="0" />
          </Field>
          <Field label="Low Stock Alert">
            <input className="input" type="number" value={form.lowStockAlert} onChange={e => setForm(f => ({ ...f, lowStockAlert: e.target.value }))} placeholder="5" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="SKU">
            <input className="input" value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} placeholder="e.g. PRD-001" />
          </Field>
        </div>
        <Field label="Description">
          <textarea className="input resize-none h-20" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Product description..." />
        </Field>
        {!editing && (
          <Field label="Initial Stock Note" hint="Saved in stock log">
            <input className="input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="e.g. Opening stock" />
          </Field>
        )}
        <Field label="Product Image" hint="Auto-compressed to WebP. Max 10MB">
          <div className="flex items-center gap-3">
            {imagePreview && <img src={imagePreview} alt="" className="w-16 h-16 rounded-xl object-cover border border-gray-200" />}
            <label className="btn-secondary cursor-pointer text-xs flex items-center gap-2"><input type="file" accept="image/*" className="hidden" onChange={handleImage} /><Camera size={14} /> {imagePreview ? 'Change Image' : 'Upload Image'}</label>
          </div>
        </Field>
        {/* Dynamic Attributes */}
        {currentType?.attributes?.length > 0 && (
          <div className="border-t border-gray-100 pt-4">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">{currentType.name} Attributes</p>
            <div className="space-y-3">
              {currentType.attributes.map((attr, i) => (
                <Field key={i} label={attr.name} required={attr.required}>
                  {attr.type === 'select' ? (
                    <select className="input" value={form.attributes[attr.name] || ''} onChange={e => setForm(f => ({ ...f, attributes: { ...f.attributes, [attr.name]: e.target.value } }))}>
                      <option value="">Select {attr.name}...</option>
                      {(attr.options || []).map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input className="input" value={form.attributes[attr.name] || ''} placeholder={attr.placeholder || attr.name} onChange={e => setForm(f => ({ ...f, attributes: { ...f.attributes, [attr.name]: e.target.value } }))} />
                  )}
                </Field>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      {/* Product Type Drawer */}
      <Drawer open={typeDrawerOpen} onClose={() => setTypeDrawerOpen(false)} title="New Product Category"
        footer={<><button className="btn-secondary flex-1" onClick={() => setTypeDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={saveType}>Create</button></>}>
        <Field label="Category Name" required>
          <input className="input" value={typeForm.name} onChange={e => setTypeForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Clothing, Grocery, Services" />
        </Field>
        <Field label="Category Icon">
          <select className="input" value={typeForm.icon} onChange={e => setTypeForm(f => ({ ...f, icon: e.target.value }))}>
            <option value="Package">Package</option>
            <option value="Tag">Tag</option>
            <option value="ShoppingCart">Cart</option>
          </select>
        </Field>
        <Field label="Display Order" hint="Lower number = shown first on WhatsApp menu">
          <input className="input" type="number" min="0" value={typeForm.sortOrder || 0} onChange={e => setTypeForm(f => ({ ...f, sortOrder: Number(e.target.value) }))} placeholder="0" />
        </Field>
        <div className="border-t border-gray-100 pt-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-gray-700">Custom Attributes</p>
            <button className="btn-secondary text-xs" onClick={addAttr}>+ Add Attribute</button>
          </div>
          <div className="space-y-4">
            {typeForm.attributes.map((attr, i) => (
              <div key={i} className="bg-gray-50 rounded-xl p-3 space-y-2">
                <div className="flex gap-2">
                  <input className="input text-xs" placeholder="Attribute name (e.g. size, weight)" value={attr.name} onChange={e => updateAttr(i, 'name', e.target.value)} />
                  <select className="input text-xs max-w-24" value={attr.type} onChange={e => updateAttr(i, 'type', e.target.value)}>
                    <option value="text">Text</option>
                    <option value="select">Dropdown</option>
                    <option value="number">Number</option>
                  </select>
                </div>
                {attr.type === 'select' && (
                  <input className="input text-xs" placeholder="Options: S, M, L, XL (comma separated)" value={(attr.options || []).join(', ')} onChange={e => updateAttr(i, 'options', e.target.value.split(',').map(s => s.trim()))} />
                )}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-gray-600">
                    <input type="checkbox" checked={attr.required} onChange={e => updateAttr(i, 'required', e.target.checked)} />
                    Required
                  </label>
                  <input className="input text-xs max-w-32" placeholder="Placeholder text" value={attr.placeholder || ''} onChange={e => updateAttr(i, 'placeholder', e.target.value)} />
                  <button className="text-red-400 text-xs hover:text-red-600" onClick={() => removeAttr(i)}>✕ Remove</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Drawer>

      {/* Bulk Upload Drawer */}
      <Drawer open={bulkDrawerOpen} onClose={() => setBulkDrawerOpen(false)} title="Bulk Upload Products"
        footer={<><button className="btn-secondary flex-1" onClick={() => setBulkDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={handleBulkUpload} disabled={uploading}>{uploading ? 'Uploading...' : 'Upload'}</button></>}>
        <div className="bg-blue-50 rounded-xl p-4 text-sm text-blue-700 mb-2">
          <div className="flex items-center gap-2 font-medium mb-1"><BarChart3 size={18} /> Smart Excel Upload</div>
          <p className="text-xs">AI will automatically detect and map your columns to the right fields. Just upload any Excel file with product data.</p>
        </div>
        <Field label="Product Category" required>
          <select className="input" value={bulkTypeId} onChange={e => setBulkTypeId(e.target.value)}>
            <option value="">Select category...</option>
            {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Excel File (.xlsx or .xls)" required>
          <input type="file" accept=".xlsx,.xls,.csv" className="input" onChange={e => setBulkFile(e.target.files[0])} />
        </Field>
        {bulkFile && <p className="text-xs text-emerald-600">✓ {bulkFile.name} selected</p>}
        <div className="bg-gray-50 rounded-xl p-3 text-xs text-gray-500">
          <p className="font-medium text-gray-700 mb-1">Expected columns (any order, AI maps them):</p>
          <p>name, price, stock, description, sku + any category-specific attributes</p>
        </div>
      </Drawer>

      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => del(confirm.id)} title="Delete Product" message={`Delete "${confirm?.name}"? This cannot be undone.`} danger />

      {/* Stock Log Drawer */}
      <Drawer open={stockLogOpen} onClose={() => setStockLogOpen(false)} title={`Stock Log — ${stockLogProduct?.name}`}
        footer={<button className="btn-secondary flex-1" onClick={() => setStockLogOpen(false)}>Close</button>}>
        {stockLogProduct && (
          <div className="space-y-4">
            {/* Current stock + quick restock */}
            <div className="bg-gray-50 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs text-gray-400">Current Stock</p>
                  <p className={`text-2xl font-bold ${stockLogProduct.stock === 0 ? 'text-red-500' : stockLogProduct.stock <= 5 ? 'text-amber-500' : 'text-gray-900'}`}>{stockLogProduct.stock}</p>
                </div>
                <div className="flex flex-col gap-2 w-full max-w-[240px]">
                  <div className="flex items-center gap-2">
                    <input className="input w-20 text-sm" type="number" min="1" placeholder="Qty" value={restockValue} onChange={e => setRestockValue(e.target.value)} />
                    <button className="btn-primary flex-1 text-xs px-3 py-2 flex items-center justify-center gap-1" onClick={() => quickRestock(stockLogProduct, restockValue, restockNote)}><PackagePlus size={13} /> Restock</button>
                  </div>
                  <input className="input text-[10px] py-1" placeholder="Add a note (optional)..." value={restockNote} onChange={e => setRestockNote(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Log entries */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Stock Movement History</p>
              {stockLogLoading ? <div className="flex justify-center py-6"><Spinner size="md" /></div> : (
                stockLogs.length > 0 ? (
                  <div className="space-y-2">
                    {stockLogs.map(log => {
                      const meta = STOCK_TYPE_LABELS[log.type] || { label: log.type, color: 'text-gray-600', bg: 'bg-gray-50' };
                      return (
                        <div key={log.id} className={`flex items-center gap-3 p-3 rounded-xl border border-gray-100 ${meta.bg}`}>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-semibold ${meta.color}`}>{meta.label}</p>
                            {log.reference && <p className="text-xs text-gray-500 truncate mt-0.5">{log.reference}</p>}
                            {log.notes && <p className="text-[10px] text-blue-500 italic mt-0.5">{log.notes}</p>}
                            <p className="text-[10px] text-gray-400 mt-0.5">{new Date(log.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                          <span className={`text-sm font-bold ${log.quantity > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            {log.quantity > 0 ? '+' : ''}{log.quantity}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : <p className="text-sm text-gray-400 text-center py-6">No stock movements recorded yet</p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
