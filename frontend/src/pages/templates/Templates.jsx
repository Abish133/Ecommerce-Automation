import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Drawer, Empty, Table, Field, Confirm } from '../../components/ui';
import { FileText, Plus } from 'lucide-react';

export default function Templates() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [delConfirm, setDelConfirm] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    language: 'en',
    category: 'MARKETING',
    bodyText: '', // Simplified components for UI purposes
  });

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const { data } = await api.get('/templates');
      setTemplates(data);
    } catch (err) {
      toast.error('Failed to load templates');
    } finally {
      setLoading(false);
    }
  };

  const openNew = () => {
    setFormData({ name: '', language: 'en', category: 'MARKETING', bodyText: '' });
    setDrawerOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.bodyText) return toast.error('Name and body are required');
    setSaving(true);
    
    try {
      const payload = {
        name: formData.name,
        language: formData.language,
        category: formData.category,
        components: [
          { type: 'BODY', text: formData.bodyText }
        ]
      };

      await api.post('/templates', payload);
      toast.success('Template saved');
      setDrawerOpen(false);
      fetchTemplates();
    } catch (err) {
      toast.error(err.error || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/templates/${id}`);
      toast.success('Deleted');
      fetchTemplates();
    } catch (err) {
      toast.error('Failed to delete');
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">WhatsApp Templates</h1>
          <p className="text-sm text-gray-400">Manage approved templates to send marketing broadcasts anytime</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> New Template</button>
      </div>

      <div className="card">
        <Table loading={loading} headers={['Template Name', 'Category / Language', 'Preview', 'Status', 'Actions']}>
          {templates.length === 0 && !loading ? (
            <tr>
              <td colSpan={5}>
                <Empty Icon={FileText} title="No templates yet" desc="Create an approved WhatsApp template to message customers outside the 24h window" action={<button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> Create Template</button>} />
              </td>
            </tr>
          ) : templates.map(t => {
            const body = Array.isArray(t.components) && t.components.find(c => c.type === 'BODY')?.text;
            return (
              <tr key={t.id} className="table-row">
                <td className="py-3 pr-4">
                  <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{new Date(t.createdAt).toLocaleDateString()}</p>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex gap-1.5 flex-col items-start">
                    <span className="badge badge-blue">{t.category}</span>
                    <span className="text-xs text-gray-400 font-mono">{t.language}</span>
                  </div>
                </td>
                <td className="py-3 pr-4">
                  <p className="text-xs text-gray-600 truncate max-w-[300px] whitespace-pre-wrap">{body || 'No text content'}</p>
                </td>
                <td className="py-3 pr-4">
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-full uppercase tracking-wider">{t.status}</span>
                </td>
                <td className="py-3">
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500 hover:bg-red-50" onClick={() => setDelConfirm({ id: t.id, name: t.name })}>Delete</button>
                </td>
              </tr>
            );
          })}
        </Table>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Add Template"
        footer={<><button className="btn-secondary flex-1" onClick={() => setDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={handleSubmit} disabled={saving}>{saving ? 'Saving...' : 'Save Template'}</button></>}>
        
        <Field label="Template Name" required hint="Lowercase, no spaces (use underscores)">
          <input className="input font-mono text-sm" type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value.toLowerCase().replace(/\s+/g, '_')})} placeholder="e.g. promotional_offer" />
        </Field>
        
        <div className="grid grid-cols-2 gap-4">
          <Field label="Language" required>
            <select className="input" value={formData.language} onChange={e => setFormData({...formData, language: e.target.value})}>
              <option value="en">English (en)</option>
              <option value="en_US">English (US)</option>
              <option value="en_GB">English (UK)</option>
              <option value="hi">Hindi (hi)</option>
              <option value="bn">Bengali (bn)</option>
            </select>
          </Field>
          <Field label="Category" required>
            <select className="input" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}>
              <option value="MARKETING">Marketing</option>
              <option value="UTILITY">Utility</option>
              <option value="AUTHENTICATION">Authentication</option>
            </select>
          </Field>
        </div>

        <Field label="Message Body" required>
          <textarea className="input resize-none h-40 font-mono text-xs leading-relaxed" value={formData.bodyText} onChange={e => setFormData({...formData, bodyText: e.target.value})} placeholder="Enter your approved template text here..." />
        </Field>

        <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs text-amber-700 mt-2">
          <strong>Note:</strong> In this MVP, adding a template here assumes it's already approved in your Meta Business Manager. Ensure the exact name and language match Meta's records.
        </div>
      </Drawer>

      <Confirm open={!!delConfirm} onClose={() => setDelConfirm(null)} onConfirm={() => delConfirm && handleDelete(delConfirm.id)} title="Delete Template" message={`Delete the template "${delConfirm?.name}"? You will not be able to use this in Broadcasts anymore.`} danger />
    </div>
  );
}
