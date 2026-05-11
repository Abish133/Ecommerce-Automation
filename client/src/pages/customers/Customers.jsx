import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Drawer, Field, Empty, Table, StatusBadge, Pagination, Spinner } from '../../components/ui';
import { Users, ShoppingCart, Calendar, Tag, Edit2, X, Plus, Eye, MapPin, Mail, Phone, Download, Ban } from 'lucide-react';

const ORDER_STATUS_COLOR = {
  pending: 'badge-yellow', confirmed: 'badge-blue', processing: 'badge-purple',
  shipped: 'badge-indigo', delivered: 'badge-green', cancelled: 'badge-red', returned: 'badge-orange',
};

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [form, setForm] = useState({ name: '', email: '', address: '', city: '', notes: '', tags: [] });
  const [newTag, setNewTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [convsLoading, setConvsLoading] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/customers', { params: { page, limit: 20, ...(search && { search }) } });
      setCustomers(data.customers); setPages(data.pages); setTotal(data.total);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (c) => {
    setSelected(c);
    setForm({ name: c.name || '', email: c.email || '', address: c.address || '', city: c.city || '', notes: c.notes || '', tags: c.tags || [] });
    setActiveTab('profile');
    setDrawerOpen(true);
    setDetailLoading(true);
    setConversations([]);
    try {
      const { data } = await api.get(`/customers/${c.id}`);
      setDetail(data);
    } catch { toast.error('Failed to load customer details'); }
    finally { setDetailLoading(false); }
  };

  const loadConversations = async (id) => {
    setConvsLoading(true);
    try {
      const { data } = await api.get(`/customers/${id}/conversations`);
      setConversations(data);
    } catch { toast.error('Failed to load chat history'); }
    finally { setConvsLoading(false); }
  };

  const toggleBlock = async () => {
    setBlocking(true);
    try {
      const { data } = await api.post(`/customers/${selected.id}/block`);
      setSelected(s => ({ ...s, isBlocked: data.isBlocked }));
      toast.success(data.isBlocked ? 'Customer blocked — bot will ignore their messages' : 'Customer unblocked');
      load();
    } catch { toast.error('Failed'); }
    finally { setBlocking(false); }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      await api.put(`/customers/${selected.id}`, form);
      toast.success('Customer updated');
      load();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const addTag = () => {
    if (!newTag.trim() || form.tags.includes(newTag.trim())) return;
    setForm(f => ({ ...f, tags: [...f.tags, newTag.trim()] }));
    setNewTag('');
  };
  const removeTag = (tag) => setForm(f => ({ ...f, tags: f.tags.filter(t => t !== tag) }));

  const resolveMediaUrl = (content) => {
    if (!content) return '';
    if (content.startsWith('http://') || content.startsWith('https://')) return content;
    const base = import.meta.env.VITE_API_URL || '';
    return `${base}${content}`;
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Customers</h1><p className="text-sm text-gray-400">{total} customers total</p></div>
        <button className="btn-secondary flex items-center gap-2" onClick={() => window.open('/api/customers/export', '_blank')}>
          <Download size={16} /> Export CSV
        </button>
      </div>
      <input className="input max-w-xs" placeholder="Search by name or phone..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      <div className="card">
        <Table loading={loading} headers={['Customer', 'Phone', 'Type', 'Orders', 'Total Spent', 'Tags', 'Last Order', 'Actions']}>
          {customers.length === 0 && !loading ? (
            <tr><td colSpan={8}><Empty icon={Users} title="No customers yet" desc="Customers will appear here when they message your WhatsApp business number" /></td></tr>
          ) : customers.map(c => (
            <tr key={c.id} className="table-row">
              <td className="py-3 pr-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-semibold text-sm">{(c.name || c.phone)?.[0]?.toUpperCase()}</div>
                  <div><p className="text-sm font-medium text-gray-900">{c.name || '—'}</p>{c.email && <p className="text-xs text-gray-400">{c.email}</p>}{c.isBlocked && <span className="text-[10px] text-red-500 flex items-center gap-0.5"><Ban size={9} /> Blocked</span>}</div>
                </div>
              </td>
              <td className="py-3 pr-4 text-sm text-gray-600">{c.phone}</td>
              <td className="py-3 pr-4"><StatusBadge status={c.isNew ? 'new' : 'returning'} /></td>
              <td className="py-3 pr-4 text-sm text-gray-700">{c.totalOrders}</td>
              <td className="py-3 pr-4 text-sm font-medium text-gray-900">₹{c.totalSpent?.toFixed(0)}</td>
              <td className="py-3 pr-4">
                <div className="flex flex-wrap gap-1">
                  {(c.tags || []).slice(0, 2).map(t => <span key={t} className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-full font-medium">{t}</span>)}
                  {(c.tags || []).length > 2 && <span className="text-[10px] text-gray-400">+{c.tags.length - 2}</span>}
                </div>
              </td>
              <td className="py-3 pr-4 text-sm text-gray-500">{c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('en-IN') : '—'}</td>
              <td className="py-3">
                <button className="btn-ghost text-xs px-2 py-1 flex items-center gap-1" onClick={() => openDetail(c)}><Eye size={12} /> View</button>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} pages={pages} onChange={setPage} />
      </div>

      {/* ── Customer Detail Drawer ──────────────────────────────────────── */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Customer Details"
        footer={<><button className="btn-secondary flex-1" onClick={() => setDrawerOpen(false)}>Close</button><button className="btn-primary flex-1" onClick={saveProfile} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button></>}>
        {selected && (
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-3 p-4 bg-emerald-50 rounded-xl">
              <div className="w-12 h-12 bg-emerald-200 rounded-full flex items-center justify-center text-emerald-800 text-lg font-bold">{(selected.name || selected.phone)?.[0]?.toUpperCase()}</div>
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{selected.name || 'Unknown'}</p>
                <p className="text-sm text-gray-500">{selected.phone}</p>
              </div>
              <StatusBadge status={selected.isNew ? 'new' : 'returning'} />
            </div>

            {/* Stats */}
            <div className="grid grid-cols-4 gap-2">
              {[['Orders', selected.totalOrders], ['Spent', `₹${selected.totalSpent?.toFixed(0)}`], ['Last Order', selected.lastOrderAt ? new Date(selected.lastOrderAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) : '—'], ['Joined', new Date(selected.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: '2-digit' })]].map(([l, v]) => (
                <div key={l} className="bg-gray-50 rounded-xl p-2.5 text-center"><p className="text-[10px] text-gray-400 uppercase">{l}</p><p className="font-semibold text-gray-900 text-sm mt-0.5">{v}</p></div>
              ))}
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
              {[['profile', 'Profile'], ['orders', 'Orders'], ['appointments', 'Appointments'], ['chat', 'Chat History']].map(([key, lbl]) => (
                <button key={key} onClick={() => { setActiveTab(key); if (key === 'chat' && conversations.length === 0) loadConversations(selected.id); }}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${activeTab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                  {lbl} {key === 'orders' && detail?.orders ? `(${detail.orders.length})` : ''}{key === 'appointments' && detail?.appointments ? `(${detail.appointments.length})` : ''}
                </button>
              ))}
            </div>

            {/* ── PROFILE TAB ──────────────────────────────────────────── */}
            {activeTab === 'profile' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Name"><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Customer name" /></Field>
                  <Field label="Email"><input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" /></Field>
                </div>
                <Field label="Address"><input className="input" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Street address" /></Field>
                <Field label="City"><input className="input" value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} placeholder="City" /></Field>
                <Field label="Tags">
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {form.tags.map(t => (
                      <span key={t} className="inline-flex items-center gap-1 text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full font-medium">
                        <Tag size={10} />{t}<button onClick={() => removeTag(t)} className="hover:text-purple-900"><X size={10} /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input className="input flex-1" value={newTag} onChange={e => setNewTag(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTag()} placeholder="Add tag..." />
                    <button className="btn-secondary text-xs px-3" onClick={addTag}><Plus size={12} /></button>
                  </div>
                </Field>
                <Field label="Notes"><textarea className="input resize-none h-20" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Add notes about this customer..." /></Field>
              </div>
            )}

            {/* ── ORDERS TAB ───────────────────────────────────────────── */}
            {activeTab === 'orders' && (
              <div>
                {detailLoading ? <div className="flex justify-center py-8"><Spinner size="md" /></div> : (
                  detail?.orders?.length > 0 ? (
                    <div className="space-y-2">
                      {detail.orders.map(o => (
                        <div key={o.id} className="border border-gray-100 rounded-xl p-3 hover:bg-gray-50 transition-colors">
                          <div className="flex items-center justify-between mb-1.5">
                            <p className="text-sm font-semibold text-gray-900">{o.orderNumber}</p>
                            <span className={ORDER_STATUS_COLOR[o.status] || 'badge-gray'}>{o.status}</span>
                          </div>
                          <div className="flex items-center justify-between text-xs text-gray-500">
                            <span>{o.items?.length} item{o.items?.length !== 1 ? 's' : ''}</span>
                            <span className="font-semibold text-gray-800">₹{Number(o.total).toLocaleString('en-IN')}</span>
                          </div>
                          <p className="text-[10px] text-gray-400 mt-1">{new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                          {/* Items preview */}
                          <div className="mt-2 flex flex-wrap gap-1">
                            {o.items?.slice(0, 3).map((item, i) => (
                              <span key={i} className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{item.name} ×{item.quantity}</span>
                            ))}
                            {o.items?.length > 3 && <span className="text-[10px] text-gray-400">+{o.items.length - 3} more</span>}
                          </div>
                          {/* Return/Exchange indicators */}
                          {o.returnStatus && <p className="text-[10px] text-orange-500 mt-1">Return: {o.returnStatus} {o.returnReason && `— ${o.returnReason}`}</p>}
                          {o.exchangeStatus && <p className="text-[10px] text-blue-500 mt-1">Exchange: {o.exchangeStatus} {o.exchangeReason && `— ${o.exchangeReason}`}</p>}
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-gray-400 text-center py-8">No orders yet</p>
                )}
              </div>
            )}

            {/* ── APPOINTMENTS TAB ─────────────────────────────────────── */}
            {activeTab === 'appointments' && (
              <div>
                {detailLoading ? <div className="flex justify-center py-8"><Spinner size="md" /></div> : (
                  detail?.appointments?.length > 0 ? (
                    <div className="space-y-2">
                      {detail.appointments.map(a => (
                        <div key={a.id} className="border border-gray-100 rounded-xl p-3">
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-sm font-semibold text-gray-900">{a.service}</p>
                            <StatusBadge status={a.status} />
                          </div>
                          <div className="flex items-center gap-3 text-xs text-gray-500">
                            <span className="flex items-center gap-1"><Calendar size={10} />{new Date(a.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            {a.staffName && <span>with {a.staffName}</span>}
                            {a.price > 0 && <span className="font-medium text-gray-700">₹{a.price}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="text-sm text-gray-400 text-center py-8">No appointments yet</p>
                )}
              </div>
            )}

            {/* ── CHAT HISTORY TAB ─────────────────────────────────────── */}
            {activeTab === 'chat' && (
              <div>
                {convsLoading ? <div className="flex justify-center py-8"><Spinner size="md" /></div> : (
                  conversations.length > 0 ? (
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {[...conversations].reverse().map(c => {
                        const isOutbound = c.direction === 'outbound';
                        const isMedia = c.type === 'image' || c.type === 'file';
                        const content = isMedia ? resolveMediaUrl(c.content) : c.content;
                        return (
                          <div key={c.id} className={`flex gap-2 ${isOutbound ? 'flex-row-reverse' : ''}`}>
                            <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-xs ${
                              isOutbound
                                ? 'bg-emerald-500 text-white rounded-tr-sm'
                                : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                            }`}>
                              {c.type === 'image' ? (
                                <img
                                  src={content}
                                  alt="Attachment"
                                  className="rounded-lg max-w-full cursor-zoom-in hover:opacity-95 transition-opacity"
                                  onClick={() => setFullscreenImage(content)}
                                />
                              ) : c.type === 'file' ? (
                                <a
                                  href={content}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-2 p-2 bg-black/5 rounded-lg hover:bg-black/10 transition-colors"
                                >
                                  <div className="w-8 h-8 rounded bg-white flex items-center justify-center text-gray-500">📄</div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium truncate max-w-[150px]">View Attachment</p>
                                    <p className="text-[10px] opacity-70">Click to open</p>
                                  </div>
                                </a>
                              ) : (
                                <p className="leading-relaxed whitespace-pre-wrap">{content}</p>
                              )}
                              <p className={`text-[10px] mt-1 ${isOutbound ? 'text-emerald-100' : 'text-gray-400'}`}>
                                {new Date(c.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : <p className="text-sm text-gray-400 text-center py-8">No conversation history yet</p>
                )}
              </div>
            )}

            {/* Block / Unblock */}
            <div className="border-t pt-3">
              <button onClick={toggleBlock} disabled={blocking}
                className={`w-full text-xs py-2 rounded-xl font-medium transition-colors ${
                  selected.isBlocked
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                    : 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                }`}>
                {blocking ? 'Processing...' : selected.isBlocked ? '✓ Unblock Customer' : '🚫 Block Customer (bot ignores messages)'}
              </button>
            </div>
          </div>
        )}
      </Drawer>
      {fullscreenImage && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 p-4" onClick={() => setFullscreenImage(null)}>
          <img
            src={fullscreenImage}
            alt="Fullscreen"
            className="max-w-full max-h-full object-contain shadow-2xl"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
