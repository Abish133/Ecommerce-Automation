import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  Building2, Users, ShoppingCart, IndianRupee, Plus, Eye,
  ToggleLeft, ToggleRight, LogIn, X, Loader, Search, TrendingUp,
} from 'lucide-react';

const api = axios.create({ baseURL: '/api/admin' });
const setAuthToken = (t) => { api.defaults.headers.common['Authorization'] = `Bearer ${t}`; };

const PLANS = ['Starter', 'Growth', 'Pro'];
const BIZ_TYPES = ['general', 'salon', 'grocery', 'fashion', 'restaurant', 'clinic'];

export default function SuperAdmin() {
  const [token, setToken] = useState(() => localStorage.getItem('sa_token'));
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginLoading, setLoginLoading] = useState(false);

  const [stats, setStats] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ businessName: '', ownerName: '', email: '', password: '', planName: 'Starter', businessType: 'general', phone: '' });
  const [creating, setCreating] = useState(false);

  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [planChanging, setPlanChanging] = useState(false);

  useEffect(() => {
    if (token) { setAuthToken(token); loadAll(); }
  }, [token, page, search]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, b] = await Promise.all([
        api.get('/stats'),
        api.get('/businesses', { params: { page, limit: 15, search } }),
      ]);
      setStats(s.data);
      setBusinesses(b.data.businesses);
      setTotal(b.data.total);
    } catch (e) {
      if (e.response?.status === 401) { localStorage.removeItem('sa_token'); setToken(null); }
    } finally { setLoading(false); }
  };

  const login = async () => {
    setLoginLoading(true);
    try {
      const { data } = await axios.post('/api/admin/login', loginForm);
      localStorage.setItem('sa_token', data.token);
      setAuthToken(data.token);
      setToken(data.token);
      toast.success('Welcome, Super Admin!');
    } catch { toast.error('Invalid credentials'); }
    finally { setLoginLoading(false); }
  };

  const createBusiness = async () => {
    if (!createForm.businessName || !createForm.ownerName || !createForm.email || !createForm.password)
      return toast.error('All fields required');
    setCreating(true);
    try {
      await api.post('/businesses', createForm);
      toast.success('Business created!');
      setCreateOpen(false);
      setCreateForm({ businessName: '', ownerName: '', email: '', password: '', planName: 'Starter', businessType: 'general', phone: '' });
      loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setCreating(false); }
  };

  const toggleBusiness = async (id) => {
    try { await api.put(`/businesses/${id}/toggle`); loadAll(); toast.success('Status updated'); }
    catch { toast.error('Failed'); }
  };

  const openDetail = async (b) => {
    setDetail(b); setDetailOpen(true);
    try { const { data } = await api.get(`/businesses/${b.id}`); setDetail(data); } catch {}
  };

  const changePlan = async (id, planName) => {
    setPlanChanging(true);
    try {
      await api.put(`/businesses/${id}/plan`, { planName });
      toast.success(`Plan changed to ${planName}`);
      const { data } = await api.get(`/businesses/${id}`);
      setDetail(data); loadAll();
    } catch (e) { toast.error(e.response?.data?.error || 'Failed'); }
    finally { setPlanChanging(false); }
  };

  const impersonate = async (id) => {
    try {
      const { data } = await api.post(`/businesses/${id}/impersonate`);
      sessionStorage.setItem('chatflow-auth-v2', JSON.stringify({
        state: { token: data.token, user: data.user, business: data.business, plan: data.plan, sidebarOpen: true },
        version: 0,
      }));
      window.open('/', '_blank');
      toast.success('Opened business dashboard in new tab');
    } catch { toast.error('Failed to impersonate'); }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center">
              <Building2 size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-gray-900">ChatFlow Admin</h1>
              <p className="text-xs text-gray-400">Super Admin Panel</p>
            </div>
          </div>
          <div className="space-y-3">
            <input className="input" type="email" placeholder="Admin email" value={loginForm.email}
              onChange={e => setLoginForm(f => ({ ...f, email: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && login()} />
            <input className="input" type="password" placeholder="Password" value={loginForm.password}
              onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && login()} />
            <button className="btn-primary w-full" onClick={login} disabled={loginLoading}>
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-600 rounded-xl flex items-center justify-center">
            <Building2 size={16} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-gray-900">ChatFlow Super Admin</h1>
            <p className="text-xs text-gray-400">{total} businesses registered</p>
          </div>
        </div>
        <button className="btn-secondary text-xs" onClick={() => { localStorage.removeItem('sa_token'); setToken(null); }}>Logout</button>
      </div>

      <div className="p-6 space-y-6">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Businesses', value: stats.totalBusinesses, Icon: Building2, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Active Businesses', value: stats.activeBusinesses, Icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
              { label: 'Total Orders', value: stats.totalOrders, Icon: ShoppingCart, color: 'text-purple-600', bg: 'bg-purple-50' },
              { label: 'Total Revenue', value: `₹${((stats.totalRevenue || 0) / 1000).toFixed(1)}k`, Icon: IndianRupee, color: 'text-amber-600', bg: 'bg-amber-50' },
            ].map(s => (
              <div key={s.label} className="bg-white rounded-2xl p-4 border border-gray-100">
                <div className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center mb-3`}>
                  <s.Icon size={18} className={s.color} />
                </div>
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {stats?.planBreakdown && (
          <div className="bg-white rounded-2xl border border-gray-100 p-4 flex items-center gap-6">
            <p className="text-sm font-semibold text-gray-700">Plan Distribution:</p>
            {stats.planBreakdown.map(p => (
              <div key={p.name} className="flex items-center gap-1.5">
                <span className="text-lg font-bold text-gray-900">{p.count}</span>
                <span className="text-sm text-gray-500">{p.name}</span>
              </div>
            ))}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-100">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 bg-gray-50 rounded-xl px-3 py-2">
              <Search size={14} className="text-gray-400" />
              <input className="flex-1 text-sm outline-none bg-transparent" placeholder="Search businesses..."
                value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <button className="btn-primary flex items-center gap-2 text-sm" onClick={() => setCreateOpen(true)}>
              <Plus size={16} /> New Business
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><Loader size={24} className="animate-spin text-gray-400" /></div>
          ) : (
            <div className="divide-y divide-gray-50">
              {businesses.map(b => (
                <div key={b.id} className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 transition-colors">
                  <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-700 font-bold text-sm flex-shrink-0">
                    {b.name[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-gray-900 truncate">{b.name}</p>
                      {!b.isActive && <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full">Suspended</span>}
                    </div>
                    <p className="text-xs text-gray-400">{b.email} · {b.businessType}</p>
                  </div>
                  <div className="hidden md:flex items-center gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><Users size={12} />{b._count?.customers || 0}</span>
                    <span className="flex items-center gap-1"><ShoppingCart size={12} />{b._count?.orders || 0}</span>
                    <span className={`px-2 py-0.5 rounded-full font-medium ${b.plan?.name === 'Pro' ? 'bg-purple-100 text-purple-700' : b.plan?.name === 'Growth' ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'}`}>
                      {b.plan?.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button className="btn-icon w-8 h-8" title="View Details" onClick={() => openDetail(b)}><Eye size={14} /></button>
                    <button className="btn-icon w-8 h-8" title="Login as Business" onClick={() => impersonate(b.id)}><LogIn size={14} /></button>
                    <button className="btn-icon w-8 h-8" title={b.isActive ? 'Suspend' : 'Activate'} onClick={() => toggleBusiness(b.id)}>
                      {b.isActive
                        ? <ToggleRight size={16} className="text-emerald-600" />
                        : <ToggleLeft size={16} className="text-gray-400" />}
                    </button>
                  </div>
                </div>
              ))}
              {businesses.length === 0 && <p className="text-sm text-gray-400 text-center py-10">No businesses found</p>}
            </div>
          )}

          {total > 15 && (
            <div className="p-4 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
              <span>Showing {(page - 1) * 15 + 1}–{Math.min(page * 15, total)} of {total}</span>
              <div className="flex gap-2">
                <button className="btn-secondary text-xs px-3" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</button>
                <button className="btn-secondary text-xs px-3" disabled={page * 15 >= total} onClick={() => setPage(p => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Business Modal */}
      {createOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Create New Business</h2>
              <button onClick={() => setCreateOpen(false)}><X size={18} className="text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Business Name *</label>
                  <input className="input" value={createForm.businessName} onChange={e => setCreateForm(f => ({ ...f, businessName: e.target.value }))} placeholder="e.g. Glamour Salon" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Business Type</label>
                  <select className="input" value={createForm.businessType} onChange={e => setCreateForm(f => ({ ...f, businessType: e.target.value }))}>
                    {BIZ_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Owner Name *</label>
                <input className="input" value={createForm.ownerName} onChange={e => setCreateForm(f => ({ ...f, ownerName: e.target.value }))} placeholder="Owner full name" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Owner Email *</label>
                <input className="input" type="email" value={createForm.email} onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))} placeholder="owner@business.com" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Password *</label>
                  <input className="input" type="password" value={createForm.password} onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))} placeholder="Min 6 chars" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Phone</label>
                  <input className="input" value={createForm.phone} onChange={e => setCreateForm(f => ({ ...f, phone: e.target.value }))} placeholder="91XXXXXXXXXX" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Plan</label>
                <select className="input" value={createForm.planName} onChange={e => setCreateForm(f => ({ ...f, planName: e.target.value }))}>
                  {PLANS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t border-gray-100">
              <button className="btn-secondary flex-1" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button className="btn-primary flex-1" onClick={createBusiness} disabled={creating}>
                {creating ? 'Creating...' : 'Create Business'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Business Detail Modal */}
      {detailOpen && detail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white">
              <h2 className="font-semibold text-gray-900">{detail.name}</h2>
              <button onClick={() => setDetailOpen(false)}><X size={18} className="text-gray-400" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[['Customers', detail._count?.customers], ['Orders', detail._count?.orders], ['Products', detail._count?.products]].map(([l, v]) => (
                  <div key={l} className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-xl font-bold text-gray-900">{v || 0}</p>
                    <p className="text-xs text-gray-400">{l}</p>
                  </div>
                ))}
              </div>

              <div className="text-sm space-y-2 bg-gray-50 rounded-xl p-3">
                {[
                  ['Email', detail.email],
                  ['Phone', detail.phone || '—'],
                  ['Type', detail.businessType],
                  ['Status', detail.isActive ? '✅ Active' : '❌ Suspended'],
                  ['WA Configured', detail.waPhoneNumberId ? '✅ Yes' : '⚠️ Not yet'],
                  ['Webhook Token', detail.waWebhookToken || '—'],
                ].map(([l, v]) => (
                  <div key={l} className="flex justify-between">
                    <span className="text-gray-400">{l}</span>
                    <span className="font-medium text-gray-800 font-mono text-xs">{v}</span>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Change Plan</p>
                <div className="flex gap-2">
                  {PLANS.map(p => (
                    <button key={p} disabled={planChanging || detail.plan?.name === p}
                      onClick={() => changePlan(detail.id, p)}
                      className={`flex-1 py-2 text-xs font-medium rounded-xl border-2 transition-all ${detail.plan?.name === p ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'border-gray-100 hover:border-gray-200 text-gray-600'}`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {detail.users?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Staff Accounts</p>
                  <div className="space-y-1.5">
                    {detail.users.map(u => (
                      <div key={u.id} className="flex items-center justify-between text-sm bg-gray-50 rounded-xl px-3 py-2">
                        <div>
                          <span className="font-medium text-gray-800">{u.name}</span>
                          <span className="text-gray-400 ml-2 text-xs">{u.email}</span>
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${u.role === 'owner' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{u.role}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button className="btn-primary flex-1 flex items-center justify-center gap-2" onClick={() => impersonate(detail.id)}>
                  <LogIn size={16} /> Login as Business
                </button>
                <button
                  className={`flex-1 text-sm font-medium py-2.5 rounded-xl border-2 transition-all ${detail.isActive ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                  onClick={() => { toggleBusiness(detail.id); setDetailOpen(false); }}>
                  {detail.isActive ? 'Suspend' : 'Activate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
