import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuthStore from '../../store/authStore';

export default function Register() {
  const [form, setForm] = useState({ businessName: '', name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const handle = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', form);
      setAuth(data.token, data.user, data.business, data.plan);
      toast.success('Business registered! 14-day trial started.');
      navigate('/');
    } catch (err) { toast.error(err.error || 'Registration failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold mx-auto mb-4 shadow-lg">CF</div>
          <h1 className="text-2xl font-bold text-gray-900">Register your e-commerce store</h1>
          <p className="text-sm text-gray-500 mt-1">14-day free trial, no credit card needed</p>
        </div>
        <div className="card shadow-md">
          <form onSubmit={handle} className="space-y-4">
            {[{ key: 'businessName', label: 'Store Name', placeholder: 'e.g. My Fashion Store' }, { key: 'name', label: 'Your Name', placeholder: 'Full name' }, { key: 'email', label: 'Email', placeholder: 'you@store.com', type: 'email' }, { key: 'password', label: 'Password', placeholder: '8+ characters', type: 'password' }].map(f => (
              <div key={f.key}>
                <label className="label">{f.label}</label>
                <input className="input" type={f.type || 'text'} placeholder={f.placeholder} value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} required />
              </div>
            ))}
            <button className="btn-primary w-full mt-2" type="submit" disabled={loading}>{loading ? 'Creating...' : 'Start Free Trial'}</button>
          </form>
        </div>
        <p className="text-center text-sm text-gray-500 mt-4">
          Already registered? <Link to="/login" className="text-emerald-600 font-medium hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
