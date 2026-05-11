import { useEffect, useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuthStore from '../../store/authStore';
import { Field, Spinner, Drawer } from '../../components/ui';
import { 
  Sprout, Rocket, Zap, Bot, Key, ShoppingCart, Users, Calendar, 
  Megaphone, BarChart3, Upload, Sparkles, UserRound, TrendingUp, 
  Target, Package, Camera, Save, Building2, Smartphone, CreditCard, 
  Lock, FlaskConical, ChevronRight, Check, Info, AlertTriangle
} from 'lucide-react';

const PLAN_CONFIG = {
  Starter: { color: 'from-sky-400 to-blue-500', badge: 'bg-sky-100 text-sky-700', Icon: Sprout },
  Growth:  { color: 'from-amber-400 to-orange-500', badge: 'bg-amber-100 text-amber-700', Icon: Rocket },
  Pro:     { color: 'from-purple-500 to-violet-600', badge: 'bg-purple-100 text-purple-700', Icon: Zap },
};

function PricingCard({ plan, currentPlan, onUpgrade, loading }) {
  const isCurrentPlan = plan.name === currentPlan;
  const cfg = PLAN_CONFIG[plan.name] || PLAN_CONFIG.Starter;
  const features = Array.isArray(plan.features) ? plan.features : [];

  const FEATURE_LABELS = {
    chatbot: { label: 'WhatsApp Chatbot', Icon: Bot },
    keywords: { label: 'Keyword Auto-Reply', Icon: Key },
    orders: { label: 'Order Management', Icon: ShoppingCart },
    customers: { label: 'Customer CRM', Icon: Users },
    appointments: { label: 'Appointments', Icon: Calendar },
    broadcasts: { label: 'Broadcasts', Icon: Megaphone },
    analytics: { label: 'Analytics Dashboard', Icon: BarChart3 },
    flows: { label: 'Flow Builder', Icon: Zap },
    bulk_upload: { label: 'Bulk Product Upload', Icon: Upload },
    ai_responses: { label: 'AI Auto-Replies', Icon: Sparkles },
    multi_staff: { label: 'Multi-Staff Accounts', Icon: UserRound },
    advanced_analytics: { label: 'Advanced Analytics', Icon: TrendingUp },
    priority_support: { label: 'Priority Support', Icon: Target },
  };

  const maxRecipients = plan.maxBroadcastRecipients || plan.maxConversations;

  return (
    <div className={`relative rounded-2xl border-2 overflow-hidden transition-all ${isCurrentPlan ? 'border-emerald-400 shadow-lg shadow-emerald-100' : 'border-gray-100 hover:border-gray-200 hover:shadow-md'}`}>
      {isCurrentPlan && (
        <div className="absolute top-3 right-3 bg-emerald-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">Current Plan</div>
      )}
      {plan.name === 'Growth' && !isCurrentPlan && (
        <div className="absolute top-3 right-3 bg-amber-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">Most Popular</div>
      )}

      <div className={`bg-gradient-to-br ${cfg.color} p-5 text-white`}>
        <div className="flex items-center gap-2 mb-1">
          <cfg.Icon size={24} />
          <h3 className="text-xl font-bold">{plan.name}</h3>
        </div>
        <div className="flex items-baseline gap-1 mt-2">
          <span className="text-3xl font-bold">₹{plan.price.toLocaleString()}</span>
          <span className="text-sm opacity-80">/month</span>
        </div>
      </div>

      {/* Limits — honest labels */}
      <div className="px-5 py-3 grid grid-cols-2 gap-2 border-b border-gray-100 bg-gray-50/50">
        {[
          ['Products', plan.maxProducts >= 9999 ? 'Unlimited' : plan.maxProducts],
          ['Staff', plan.maxStaff >= 20 ? '20+' : plan.maxStaff],
          ['Broadcasts/mo', plan.maxBroadcasts >= 999 ? 'Unlimited' : `${plan.maxBroadcasts}`],
          ['Recipients/mo', maxRecipients >= 99999 ? 'Unlimited' : `${(maxRecipients/1000).toFixed(0)}k`],
        ].map(([l, v]) => (
          <div key={l} className="text-center py-1">
            <p className="text-sm font-bold text-gray-900">{v}</p>
            <p className="text-xs text-gray-400">{l}</p>
          </div>
        ))}
      </div>

      {/* Features */}
      <div className="px-5 py-4">
        <div className="space-y-2">
          {features.map(f => {
            const feat = FEATURE_LABELS[f];
            return (
              <div key={f} className="flex items-center gap-2 text-sm text-gray-700">
                <span className="text-emerald-500 text-xs">✓</span>
                {feat ? (
                  <span className="flex items-center gap-1.5 leading-none">
                    <feat.Icon size={14} className="text-gray-400" />
                    {feat.label}
                  </span>
                ) : (
                  <span>{f}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-5 pb-5">
        {isCurrentPlan ? (
          <div className="w-full py-2.5 bg-emerald-50 text-emerald-700 text-sm font-semibold rounded-xl text-center border border-emerald-200">✓ Active Plan</div>
        ) : (
          <button onClick={() => onUpgrade(plan)} disabled={loading}
            className={`w-full py-2.5 bg-gradient-to-r ${cfg.color} text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-60`}>
            {loading ? 'Processing...' : `Upgrade to ${plan.name} →`}
          </button>
        )}
      </div>
    </div>
  );
}

export default function Settings() {
  const location = useLocation();
  const { user, business: biz, plan: currentPlan, token, updatePlan } = useAuthStore();
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('business');
  const [bizForm, setBizForm] = useState({});
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [staff, setStaff] = useState([]);
  const [staffDrawerOpen, setStaffDrawerOpen] = useState(false);
  const [editStaffOpen, setEditStaffOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [staffForm, setStaffForm] = useState({ name: '', email: '', password: '', role: 'staff', permissions: [] });
  const [editStaffForm, setEditStaffForm] = useState({ name: '', email: '', role: 'staff', permissions: [], password: '' });
  const [plans, setPlans] = useState([]);
  const [savingStaff, setSavingStaff] = useState(false);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [testingWA, setTestingWA] = useState(false);
  const [newBlockDate, setNewBlockDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const rzpLoaded = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    if (tab) setActiveTab(tab);
  }, [location]);

  useEffect(() => {
    if (!rzpLoaded.current) {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
      rzpLoaded.current = true;
    }
  }, []);

  useEffect(() => {
    Promise.all([api.get('/business'), api.get('/auth/staff'), api.get('/subscription/plans')])
      .then(([b, s, p]) => {
        setBusiness(b.data);
        setBizForm({
          name: b.data.name || '', phone: b.data.phone || '', address: b.data.address || '',
          waPhoneNumberId: b.data.waPhoneNumberId || '', waAccessToken: b.data.waAccessToken || '',
          waWebhookToken: b.data.waWebhookToken || '', waBusinessId: b.data.waBusinessId || '',
          waAppSecret: b.data.waAppSecret || '',
          razorpayKeyId: b.data.razorpayKeyId || '', razorpayKeySecret: '',
          lowStockThreshold: b.data.lowStockThreshold || 5,
          notificationPrefs: b.data.notificationPrefs || {},
          workingHours: b.data.workingHours || {},
        });
        setLogoPreview(b.data.logo);
        setStaff(s.data);
        setPlans(p.data);
      })
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setLoading(false));
  }, []);

  const saveBusiness = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(bizForm).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) {
          const val = typeof v === 'object' ? JSON.stringify(v) : v;
          fd.append(k, val);
        }
      });
      if (logoFile) fd.append('logo', logoFile);
      await api.put('/business', fd);
      toast.success('Settings saved ✓');
    } catch (e) { toast.error(e.error || 'Failed to save'); }
    finally { setSaving(false); }
  };

  const handleUpgrade = async (plan) => {
    setUpgradeLoading(true);
    try {
      const { data } = await api.post('/subscription/create-order', { planId: plan.id });

      if (data.testMode) {
        toast.loading('Processing test payment...', { id: 'test-pay' });
        await new Promise(r => setTimeout(r, 1500));
        const verify = await api.post('/subscription/verify', {
          planId: plan.id, testMode: true,
          razorpay_order_id: data.orderId,
          razorpay_payment_id: `test_pay_${Date.now()}`,
        });
        toast.dismiss('test-pay');
        toast.success(verify.data.message);
        updatePlan(verify.data.plan);
        const [s, p] = await Promise.all([api.get('/auth/staff'), api.get('/subscription/plans')]);
        setStaff(s.data); setPlans(p.data);
        setUpgradeLoading(false);
        return;
      }

      if (!window.Razorpay) return toast.error('Razorpay not loaded');
      const rzp = new window.Razorpay({
        key: data.keyId, amount: data.amount, currency: data.currency,
        name: 'ChatFlow', description: `Upgrade to ${data.planName} Plan`,
        order_id: data.orderId,
        handler: async (response) => {
          try {
            const verify = await api.post('/subscription/verify', { ...response, planId: plan.id });
            toast.success(verify.data.message);
            updatePlan(verify.data.plan);
          } catch { toast.error('Payment verification failed'); }
        },
        theme: { color: '#16a34a' },
      });
      rzp.open();
    } catch (e) { toast.error(e.error || 'Failed to initiate payment'); }
    finally { setUpgradeLoading(false); }
  };

  const testWhatsApp = async () => {
    setTestingWA(true);
    try {
      const { data } = await api.post('/business/test-whatsapp', { phone: bizForm.phone });
      toast.success(data.message);
    } catch (e) { toast.error(e.error || 'Test failed. Check your credentials.'); }
    finally { setTestingWA(false); }
  };

  const changePassword = async () => {
    if (pwForm.newPassword !== pwForm.confirmPassword) return toast.error('Passwords do not match');
    if (pwForm.newPassword.length < 6) return toast.error('Minimum 6 characters');
    try {
      await api.put('/auth/password', { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      toast.success('Password changed ✓');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (e) { toast.error(e.error || 'Failed'); }
  };

  const createStaff = async () => {
    if (!staffForm.name || !staffForm.email) return toast.error('Name and email required');
    setSavingStaff(true);
    try {
      await api.post('/auth/staff', staffForm);
      toast.success('Staff account created ✓');
      setStaffDrawerOpen(false);
      const { data } = await api.get('/auth/staff');
      setStaff(data);
      setStaffForm({ name: '', email: '', password: '', role: 'staff', permissions: [] });
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSavingStaff(false); }
  };

  const toggleStaff = async (s) => {
    try {
      await api.put(`/auth/staff/${s.id}`, { isActive: !s.isActive });
      const { data } = await api.get('/auth/staff');
      setStaff(data);
    } catch { toast.error('Failed'); }
  };

  const openEditStaff = (s) => {
    setEditingStaff(s);
    setEditStaffForm({ name: s.name, email: s.email, role: s.role, permissions: s.permissions || [], password: '' });
    setEditStaffOpen(true);
  };

  const saveEditStaff = async () => {
    setSavingStaff(true);
    try {
      const payload = { name: editStaffForm.name, email: editStaffForm.email, role: editStaffForm.role, permissions: editStaffForm.permissions };
      if (editStaffForm.password) payload.password = editStaffForm.password;
      await api.put(`/auth/staff/${editingStaff.id}`, payload);
      toast.success('Staff updated ✓');
      setEditStaffOpen(false);
      const { data } = await api.get('/auth/staff');
      setStaff(data);
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSavingStaff(false); }
  };

  const PERMS = [
    { key: 'products', label: 'Products', Icon: Package },
    { key: 'orders', label: 'Orders', Icon: ShoppingCart },
    { key: 'customers', label: 'Customers', Icon: Users },
    { key: 'appointments', label: 'Appointments', Icon: Calendar },
    { key: 'broadcasts', label: 'Broadcasts', Icon: Megaphone },
    { key: 'keywords', label: 'Keywords', Icon: Key },
    { key: 'analytics', label: 'Analytics', Icon: BarChart3 },
  ];

  const TABS = [
    { id: 'business', label: 'Business', Icon: Building2 },
    { id: 'whatsapp', label: 'WhatsApp', Icon: Smartphone },
    { id: 'billing', label: 'Billing', Icon: CreditCard },
    { id: 'staff', label: 'Staff', Icon: Users },
    { id: 'notifications', label: 'Notifications', Icon: Info },
    { id: 'hours', label: 'Working Hours', Icon: Calendar },
    { id: 'security', label: 'Security', Icon: Lock },
  ];

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size="lg" /></div>;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="text-sm text-gray-400">Manage your business configuration and account</p>
      </div>

      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit overflow-x-auto">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 ${activeTab === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            <t.Icon size={14} />
            {t.label}
          </button>
        ))}
      </div>

      {/* BUSINESS */}
      {activeTab === 'business' && (
        <div className="card space-y-5">
          <h2 className="section-title">Business Information</h2>
          <div className="flex items-center gap-4">
            {logoPreview
              ? <img src={logoPreview} alt="Logo" className="w-16 h-16 rounded-2xl object-cover border border-gray-200 shadow-sm" />
              : <div className="w-16 h-16 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-sm">{biz?.name?.[0]}</div>
            }
            <label className="btn-secondary cursor-pointer flex items-center gap-2">
              <input type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files[0]) { setLogoFile(e.target.files[0]); setLogoPreview(URL.createObjectURL(e.target.files[0])); } }} />
              <Camera size={14} /> Change Logo
            </label>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Business Name" required><input className="input" value={bizForm.name || ''} onChange={e => setBizForm(f => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Phone Number" hint="Used for low stock WhatsApp alerts"><input className="input" value={bizForm.phone || ''} onChange={e => setBizForm(f => ({ ...f, phone: e.target.value }))} placeholder="91XXXXXXXXXX" /></Field>
          </div>
          <Field label="Address"><textarea className="input resize-none h-20" value={bizForm.address || ''} onChange={e => setBizForm(f => ({ ...f, address: e.target.value }))} placeholder="Full business address" /></Field>
          <Field label="Low Stock Alert Threshold" hint="Get alerted when product stock falls to or below this number">
            <input className="input" type="number" min="1" max="100" value={bizForm.lowStockThreshold || 5} onChange={e => setBizForm(f => ({ ...f, lowStockThreshold: e.target.value }))} />
          </Field>
          <button className="btn-primary flex items-center gap-2" onClick={saveBusiness} disabled={saving}>{saving ? 'Saving...' : <><Save size={16} /> Save Changes</>}</button>
        </div>
      )}

      {/* WHATSAPP */}
      {activeTab === 'whatsapp' && (
        <div className="space-y-4">
          <div className="card">
            <h2 className="section-title">WhatsApp Business API</h2>
            <div className="bg-white border rounded-xl p-6 mb-6 shadow-sm">
              <h3 className="font-bold text-lg mb-5 text-emerald-800 flex items-center gap-2"><Rocket size={20} /> Meta API Setup Guide</h3>
              <div className="space-y-5">
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</div>
                  <div>
                    <p className="font-semibold text-gray-800 text-sm">Create a Meta App</p>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">Go to <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">developers.facebook.com</a>, create an app, select <strong>Business</strong> type, and add the <strong>WhatsApp</strong> product.</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</div>
                  <div>
                    <p className="font-semibold text-gray-800 text-sm">Get API Credentials</p>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">Under <em>WhatsApp › API Setup</em>, copy your <strong>Phone Number ID</strong> and <strong>Business Account ID</strong>. Generate a <strong>Permanent Access Token</strong> from Business Settings › System Users.</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</div>
                  <div>
                    <p className="font-semibold text-gray-800 text-sm">Configure Webhook</p>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">Under <em>WhatsApp › Configuration</em>, set webhook to:</p>
                    <ul className="text-xs text-gray-500 mt-1.5 space-y-1 list-disc list-inside">
                      <li>Callback URL: <code className="bg-gray-100 text-pink-600 px-1.5 py-0.5 rounded font-mono">{window.location.origin}/api/webhook</code></li>
                      <li>Verify Token: Your custom token (enter below)</li>
                      <li>Subscribe to: <strong>messages</strong> event</li>
                    </ul>
                    <p className="text-xs text-amber-600 font-medium mt-2 bg-amber-50 flex items-center gap-1.5 px-2 py-1 rounded"><AlertTriangle size={14} /> Get your App Secret from App Settings › Basic for enhanced security</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid gap-4">
              {[
                ['waPhoneNumberId','Phone Number ID','123456789012345','text'],
                ['waAccessToken','Permanent Access Token','EAAxxxx... (keep secret)','password'],
                ['waWebhookToken','Webhook Verify Token','your-secret-webhook-token','text'],
                ['waBusinessId','Business Account ID (optional)','123456789','text'],
                ['waAppSecret','App Secret (for webhook security)','abcdef1234567890...','password'],
              ].map(([k,l,p,t]) => (
                <Field key={k} label={l}>
                  <input className="input font-mono text-sm" type={t} value={bizForm[k] || ''} onChange={e => setBizForm(f => ({ ...f, [k]: e.target.value }))} placeholder={p} />
                </Field>
              ))}
            </div>
            <button className="btn-primary mt-4 flex items-center gap-2" onClick={saveBusiness} disabled={saving}>{saving ? 'Saving...' : <><Save size={16} /> Save WhatsApp Config</>}</button>
            <button className="btn-secondary mt-2 flex items-center gap-2" onClick={testWhatsApp} disabled={testingWA}>
              {testingWA ? <><Spinner size="sm" /> Testing...</> : <><Check size={16} /> Send Test Message</>}
            </button>
            <p className="text-xs text-gray-400 mt-1">Sends a test WhatsApp message to your business phone number to verify credentials work.</p>
          </div>

          <div className="card">
            <h2 className="section-title">Razorpay (Customer Payments)</h2>
            <p className="text-xs text-gray-400 mb-4">Add Razorpay keys to enable customer payments via WhatsApp</p>
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs text-amber-700 mb-4 flex items-center gap-2">
              <FlaskConical size={14} /> <strong>Test Mode:</strong> Use keys starting with <code>rzp_test_</code> for testing. Switch to <code>rzp_live_</code> for production.
            </div>
            {[['razorpayKeyId','Razorpay Key ID','rzp_test_xxxxxxxxxx'],['razorpayKeySecret','Razorpay Key Secret','Enter new secret to update']].map(([k,l,p]) => (
              <Field key={k} label={l} className="mb-3">
                <input className="input font-mono text-sm" type="password" value={bizForm[k] || ''} onChange={e => setBizForm(f => ({ ...f, [k]: e.target.value }))} placeholder={p} />
              </Field>
            ))}
            <button className="btn-primary mt-2" onClick={saveBusiness} disabled={saving}>Save Payment Keys</button>
          </div>
        </div>
      )}

      {/* BILLING */}
      {activeTab === 'billing' && (
        <div className="space-y-6">
          <div className={`bg-gradient-to-r ${PLAN_CONFIG[currentPlan?.name]?.color || 'from-gray-400 to-gray-500'} rounded-2xl p-5 text-white`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80 font-medium">Current Plan</p>
                <p className="text-3xl font-bold mt-1">{currentPlan?.name}</p>
                <p className="text-sm opacity-70 mt-1">
                  {currentPlan?.maxProducts >= 9999 ? 'Unlimited' : currentPlan?.maxProducts} products · {currentPlan?.maxStaff} staff · {currentPlan?.maxBroadcasts >= 999 ? 'Unlimited' : currentPlan?.maxBroadcasts} broadcasts/mo
                </p>
              </div>
              <div className="text-5xl opacity-20">
                {(() => {
                  const Icon = PLAN_CONFIG[currentPlan?.name]?.Icon || Package;
                  return <Icon size={48} />;
                })()}
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
            <p className="font-semibold mb-1">ℹ️ About WhatsApp Messaging Costs</p>
            <p className="text-xs leading-relaxed">ChatFlow connects to <strong>your own</strong> WhatsApp Business account. Meta charges for messaging directly on your Meta account — this is <strong>separate</strong> from your ChatFlow subscription. The <em>Recipients/mo</em> limit is a ChatFlow platform cap to prevent abuse. <a href="https://business.whatsapp.com/products/platform-pricing" target="_blank" rel="noreferrer" className="underline">See Meta pricing →</a></p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 flex items-center gap-2">
            <FlaskConical size={14} /> <strong>Test Mode Active.</strong> Payments use Razorpay test environment. No real money is charged.
          </div>

          <div>
            <h2 className="section-title">Choose Your Plan</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {plans.map(p => (
                <PricingCard key={p.id} plan={p} currentPlan={currentPlan?.name} onUpgrade={handleUpgrade} loading={upgradeLoading} />
              ))}
            </div>
            <p className="mt-4 text-xs text-center text-gray-400 max-w-2xl mx-auto leading-relaxed">
              <strong>Broadcasts/mo</strong> = number of broadcast campaigns you can create. <strong>Recipients/mo</strong> = total customers you can reach across all broadcasts. Standard WhatsApp Business API rates apply separately through Meta.
            </p>
          </div>

          <div className="card bg-gray-50 border-dashed">
            <h3 className="font-semibold text-gray-700 mb-2 flex items-center gap-2"><Lock size={16} /> Secure Payments by Razorpay</h3>
            <p className="text-xs text-gray-400">All payments are processed securely through Razorpay. We don't store your card details.</p>
          </div>
        </div>
      )}

      {/* STAFF */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="section-title mb-0">Staff Accounts</h2>
                <p className="text-xs text-gray-400 mt-0.5">{staff.length} / {currentPlan?.maxStaff} accounts used</p>
              </div>
              <button className="btn-primary" onClick={() => setStaffDrawerOpen(true)}>+ Add Staff</button>
            </div>
            <div className="space-y-3">
              {staff.map(s => (
                <div key={s.id} className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="w-9 h-9 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-semibold text-sm flex-shrink-0">{s.name?.[0]?.toUpperCase()}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{s.name}</p>
                    <p className="text-xs text-gray-400">{s.email} · <span className="capitalize font-medium">{s.role}</span></p>
                    {s.role === 'staff' && <p className="text-xs text-gray-300 mt-0.5">Access: {(s.permissions || []).join(', ') || 'none'}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {s.lastLogin && <p className="text-xs text-gray-300 hidden sm:block">{new Date(s.lastLogin).toLocaleDateString()}</p>}
                    {s.id !== user?.id && (
                      <>
                        <button onClick={() => openEditStaff(s)} className="text-xs px-2 py-1.5 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors">Edit</button>
                        <button onClick={() => toggleStaff(s)} className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${s.isActive ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200' : 'bg-red-100 text-red-600 hover:bg-red-200'}`}>
                          {s.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </>
                    )}
                    {s.id === user?.id && <span className="text-xs text-gray-300">(you)</span>}
                  </div>
                </div>
              ))}
              {staff.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No staff yet. Add your first team member.</p>}
            </div>
          </div>

          <Drawer open={staffDrawerOpen} onClose={() => setStaffDrawerOpen(false)} title="Add Staff Account"
            footer={<><button className="btn-secondary flex-1" onClick={() => setStaffDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={createStaff} disabled={savingStaff}>{savingStaff ? 'Creating...' : 'Create Account'}</button></>}>
            <Field label="Full Name" required><input className="input" value={staffForm.name} onChange={e => setStaffForm(f => ({ ...f, name: e.target.value }))} placeholder="Staff member name" /></Field>
            <Field label="Email" required><input className="input" type="email" value={staffForm.email} onChange={e => setStaffForm(f => ({ ...f, email: e.target.value }))} placeholder="staff@yourbusiness.com" /></Field>
            <Field label="Password" hint="Staff can change this after first login">
              <input className="input" type="password" value={staffForm.password} onChange={e => setStaffForm(f => ({ ...f, password: e.target.value }))} placeholder="Initial password" />
            </Field>
            <Field label="Role">
              <select className="input" value={staffForm.role} onChange={e => setStaffForm(f => ({ ...f, role: e.target.value }))}>
                <option value="staff">Staff — manages day-to-day operations</option>
                <option value="analytics">Analytics Only — view reports only</option>
              </select>
            </Field>
            {staffForm.role === 'staff' && (
              <div className="border border-gray-100 rounded-xl p-4">
                <p className="text-sm font-medium text-gray-700 mb-3">Screen Access Permissions</p>
                <div className="grid grid-cols-2 gap-2">
                  {PERMS.map(p => (
                    <label key={p.key} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input type="checkbox" checked={staffForm.permissions.includes(p.key)}
                        onChange={e => setStaffForm(f => ({ ...f, permissions: e.target.checked ? [...f.permissions, p.key] : f.permissions.filter(x => x !== p.key) }))} />
                      <div className="flex items-center gap-1.5">
                        <p.Icon size={14} className="text-gray-400" />
                        <span className="text-sm text-gray-700">{p.label}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </Drawer>

          {/* Edit Staff Drawer */}
          <Drawer open={editStaffOpen} onClose={() => setEditStaffOpen(false)} title={`Edit — ${editingStaff?.name}`}
            footer={<><button className="btn-secondary flex-1" onClick={() => setEditStaffOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={saveEditStaff} disabled={savingStaff}>{savingStaff ? 'Saving...' : 'Save Changes'}</button></>}>
            <Field label="Full Name" required><input className="input" value={editStaffForm.name} onChange={e => setEditStaffForm(f => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Email" required><input className="input" type="email" value={editStaffForm.email} onChange={e => setEditStaffForm(f => ({ ...f, email: e.target.value }))} /></Field>
            <Field label="New Password" hint="Leave blank to keep current password">
              <input className="input" type="password" value={editStaffForm.password} onChange={e => setEditStaffForm(f => ({ ...f, password: e.target.value }))} placeholder="Enter new password (optional)" />
            </Field>
            <Field label="Role">
              <select className="input" value={editStaffForm.role} onChange={e => setEditStaffForm(f => ({ ...f, role: e.target.value }))}>
                <option value="staff">Staff</option>
                <option value="analytics">Analytics Only</option>
              </select>
            </Field>
            {editStaffForm.role === 'staff' && (
              <div className="border border-gray-100 rounded-xl p-4">
                <p className="text-sm font-medium text-gray-700 mb-3">Screen Access Permissions</p>
                <div className="grid grid-cols-2 gap-2">
                  {PERMS.map(p => (
                    <label key={p.key} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input type="checkbox" checked={editStaffForm.permissions.includes(p.key)}
                        onChange={e => setEditStaffForm(f => ({ ...f, permissions: e.target.checked ? [...f.permissions, p.key] : f.permissions.filter(x => x !== p.key) }))} />
                      <div className="flex items-center gap-1.5">
                        <p.Icon size={14} className="text-gray-400" />
                        <span className="text-sm text-gray-700">{p.label}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </Drawer>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && (() => {
        const prefs = bizForm.notificationPrefs || {};
        const setPrefs = (key, val) => setBizForm(f => ({ ...f, notificationPrefs: { ...(f.notificationPrefs || {}), [key]: val } }));
        const NOTIF_OPTIONS = [
          { key: 'new_order', label: 'New Order', desc: 'WhatsApp alert when a customer places an order' },
          { key: 'low_stock', label: 'Low Stock Alert', desc: 'Hourly check — alert when products run low' },
          { key: 'new_customer', label: 'New Customer', desc: 'Alert when a new customer messages for the first time' },
          { key: 'return_request', label: 'Return / Exchange Request', desc: 'Alert when a customer initiates a return or exchange' },
          { key: 'support_session', label: 'Support Chat Started', desc: 'Alert when a customer requests live support' },
        ];
        return (
          <div className="card space-y-5">
            <div>
              <h2 className="section-title">WhatsApp Notification Preferences</h2>
              <p className="text-xs text-gray-400">All notifications are sent to your business phone number via WhatsApp.</p>
            </div>
            <div className="space-y-3">
              {NOTIF_OPTIONS.map(opt => (
                <div key={opt.key} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{opt.label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{opt.desc}</p>
                  </div>
                  <button onClick={() => setPrefs(opt.key, prefs[opt.key] === false ? true : false)}
                    className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${prefs[opt.key] === false ? 'bg-gray-200' : 'bg-emerald-500'}`}>
                    <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${prefs[opt.key] === false ? 'left-0.5' : 'left-5'}`} />
                  </button>
                </div>
              ))}
            </div>
            <button className="btn-primary flex items-center gap-2" onClick={saveBusiness} disabled={saving}>{saving ? 'Saving...' : <><Save size={16} /> Save Preferences</>}</button>
          </div>
        );
      })()}

      {/* WORKING HOURS */}
      {activeTab === 'hours' && (() => {
        const wh = bizForm.workingHours || {};
        const slots = wh.slots || ['10:00', '14:00', '17:00'];
        const blockedDates = wh.blockedDates || [];
        const setWH = (key, val) => setBizForm(f => ({ ...f, workingHours: { ...(f.workingHours || {}), [key]: val } }));
        return (
          <div className="space-y-4">
            <div className="card space-y-4">
              <div>
                <h2 className="section-title">Appointment Time Slots</h2>
                <p className="text-xs text-gray-400">These time slots appear when customers book appointments via WhatsApp.</p>
              </div>
              <div className="space-y-2">
                {slots.map((s, i) => {
                  const [h, m] = s.split(':'); const hour = parseInt(h);
                  const label = `${hour > 12 ? hour - 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
                  return (
                    <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                      <span className="text-sm font-medium text-gray-700 flex-1">{label} <span className="text-gray-400 text-xs">({s})</span></span>
                      <button onClick={() => setWH('slots', slots.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600 text-xs">Remove</button>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input className="input flex-1" type="time" value={newSlot} onChange={e => setNewSlot(e.target.value)} />
                <button className="btn-secondary" onClick={() => { if (newSlot && !slots.includes(newSlot)) { setWH('slots', [...slots, newSlot].sort()); setNewSlot(''); } }}>+ Add Slot</button>
              </div>
            </div>
            <div className="card space-y-4">
              <div>
                <h2 className="section-title">Blocked Dates</h2>
                <p className="text-xs text-gray-400">Customers cannot book appointments on these dates (holidays, closures).</p>
              </div>
              <div className="space-y-2">
                {blockedDates.length === 0 && <p className="text-xs text-gray-400">No blocked dates. Add dates when you're closed.</p>}
                {blockedDates.map((d, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-red-50 rounded-xl border border-red-100">
                    <span className="text-sm font-medium text-gray-700 flex-1">{new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                    <button onClick={() => setWH('blockedDates', blockedDates.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600 text-xs">Remove</button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input className="input flex-1" type="date" value={newBlockDate} onChange={e => setNewBlockDate(e.target.value)} min={new Date().toISOString().split('T')[0]} />
                <button className="btn-secondary" onClick={() => { if (newBlockDate && !blockedDates.includes(newBlockDate)) { setWH('blockedDates', [...blockedDates, newBlockDate].sort()); setNewBlockDate(''); } }}>Block Date</button>
              </div>
            </div>
            <button className="btn-primary flex items-center gap-2" onClick={saveBusiness} disabled={saving}>{saving ? 'Saving...' : <><Save size={16} /> Save Working Hours</>}</button>
          </div>
        );
      })()}

      {/* SECURITY */}
      {activeTab === 'security' && (
        <div className="card max-w-md space-y-4">
          <h2 className="section-title">Change Password</h2>
          <Field label="Current Password">
            <input className="input" type="password" value={pwForm.currentPassword} onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))} />
          </Field>
          <Field label="New Password">
            <input className="input" type="password" value={pwForm.newPassword} onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))} />
          </Field>
          <Field label="Confirm New Password">
            <input className="input" type="password" value={pwForm.confirmPassword} onChange={e => setPwForm(f => ({ ...f, confirmPassword: e.target.value }))} />
          </Field>
          <button className="btn-primary flex items-center gap-2" onClick={changePassword}><Lock size={16} /> Change Password</button>
        </div>
      )}
    </div>
  );
}
