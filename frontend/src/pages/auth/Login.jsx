import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuthStore from '../../store/authStore';
import { ShoppingBag, Store, Home } from 'lucide-react';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const handle = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', form);
      setAuth(data.token, data.user, data.business, data.plan);
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate('/');
    } catch (err) {
      toast.error(err.error || 'Login failed');
    } finally { setLoading(false); }
  };

  const demoLogins = [
    { label: 'TechZone Electronics', email: 'techzone@chatflow.demo', pass: 'techzone123', Icon: ShoppingBag },
    { label: 'StyleHub Fashion', email: 'stylehub@chatflow.demo', pass: 'stylehub123', Icon: Store },
    { label: 'HomeNest Living', email: 'homenest@chatflow.demo', pass: 'homenest123', Icon: Home },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4 shadow-lg">CF</div>
          <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-sm text-gray-500 mt-1">Sign in to your ChatFlow account</p>
        </div>

        <div className="card shadow-md">
          <form onSubmit={handle} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="you@business.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" placeholder="••••••••" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
            </div>
            <button className="btn-primary w-full mt-2" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-gray-100">
            <p className="text-xs text-gray-400 text-center mb-3">Quick demo logins</p>
            <div className="space-y-2">
              {demoLogins.map(d => (
                <button key={d.email} className="w-full text-left px-3 py-2.5 rounded-xl border border-gray-100 hover:bg-emerald-50 hover:border-emerald-200 transition-all text-sm flex items-center gap-3" onClick={() => setForm({ email: d.email, password: d.pass })}>
                  <div className="p-2 bg-gray-50 rounded-lg text-gray-400">
                    <d.Icon size={16} />
                  </div>
                  <div>
                    <span className="font-medium text-gray-700 block">{d.label}</span>
                    <span className="text-xs text-gray-400 block">{d.email}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500 mt-4">
          No account? <Link to="/register" className="text-emerald-600 font-medium hover:underline">Register business</Link>
        </p>
      </div>
    </div>
  );
}
