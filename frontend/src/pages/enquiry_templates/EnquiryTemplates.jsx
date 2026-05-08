import { useEffect, useMemo, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Drawer, Field, Empty, Table, StatusBadge, Confirm, Modal } from '../../components/ui';
import {
  ClipboardList, Plus, Send, Trash2, Users, Tag as TagIcon, User as UserIcon,
  Sparkles, ChevronDown, ChevronUp, FileText, Eye, Download, X,
  Type, List as ListIcon, ToggleLeft, Star, Hash, AlignLeft, CircleDot,
} from 'lucide-react';

const FIELD_TYPES = [
  { value: 'text',     label: 'Short text',  icon: Type,      hint: 'Single-line answer' },
  { value: 'textarea', label: 'Long text',   icon: AlignLeft, hint: 'Multi-line answer' },
  { value: 'number',   label: 'Number',      icon: Hash,      hint: 'Numeric input' },
  { value: 'radio',    label: 'Radio',       icon: CircleDot, hint: '≤3 options = buttons' },
  { value: 'dropdown', label: 'Dropdown',    icon: ListIcon,  hint: 'Many options via list' },
  { value: 'yes_no',   label: 'Yes / No',    icon: ToggleLeft,hint: 'Two-option toggle' },
  { value: 'rating',   label: 'Rating 1-5',  icon: Star,      hint: 'Star rating' },
];

const SEGMENT_PRESETS = [
  { value: 'all',        label: 'All customers' },
  { value: 'new',        label: 'New customers' },
  { value: 'returning',  label: 'Returning customers' },
  { value: 'vip',        label: 'VIP (₹10k+ spent)' },
  { value: 'inactive',   label: 'Inactive (30d+)' },
];

function newField() {
  return {
    id: `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    type: 'text',
    label: '',
    required: true,
    options: [],
    placeholder: '',
  };
}

export default function EnquiryTemplates() {
  const [tab, setTab] = useState('templates'); // templates | campaigns | responses

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="page-title flex items-center gap-2"><ClipboardList size={22} className="text-emerald-600" /> Enquiry Templates</h1>
        <p className="text-sm text-gray-400">Build dynamic WhatsApp forms, send to customers, and collect responses.</p>
      </div>

      <div className="flex gap-2 border-b border-gray-100">
        {['templates', 'campaigns', 'responses'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-all ${tab === t ? 'border-emerald-500 text-emerald-700' : 'border-transparent text-gray-400 hover:text-gray-700'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'templates' && <TemplatesTab />}
      {tab === 'campaigns' && <CampaignsTab />}
      {tab === 'responses' && <ResponsesTab />}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  Templates Tab
// ════════════════════════════════════════════════════════════════════════════
function TemplatesTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', introMessage: '', endMessage: '', fields: [], isActive: true });
  const [delConfirm, setDelConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/enquiry/templates');
      setItems(data);
    } catch { toast.error('Failed to load templates'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', description: '', introMessage: '', endMessage: '', fields: [newField()], isActive: true });
    setDrawer(true);
  };
  const openEdit = async (id) => {
    try {
      const { data } = await api.get(`/enquiry/templates/${id}`);
      setEditing(data);
      setForm({
        name: data.name || '',
        description: data.description || '',
        introMessage: data.introMessage || '',
        endMessage: data.endMessage || '',
        fields: Array.isArray(data.fields) && data.fields.length ? data.fields : [newField()],
        isActive: data.isActive !== false,
      });
      setDrawer(true);
    } catch { toast.error('Failed to load'); }
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error('Name is required');
    const cleanFields = form.fields.filter(f => f.label?.trim());
    if (!cleanFields.length) return toast.error('Add at least one field');
    for (const f of cleanFields) {
      if ((f.type === 'radio' || f.type === 'dropdown') && !(f.options || []).filter(Boolean).length) {
        return toast.error(`Add options for "${f.label}"`);
      }
    }
    setSaving(true);
    try {
      const payload = { ...form, fields: cleanFields };
      if (editing) await api.put(`/enquiry/templates/${editing.id}`, payload);
      else await api.post('/enquiry/templates', payload);
      toast.success(editing ? 'Updated' : 'Template created');
      setDrawer(false);
      load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const del = async (id) => {
    try { await api.delete(`/enquiry/templates/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const updateField = (idx, patch) => {
    setForm(f => {
      const fields = [...f.fields];
      fields[idx] = { ...fields[idx], ...patch };
      return { ...f, fields };
    });
  };
  const moveField = (idx, dir) => {
    setForm(f => {
      const fields = [...f.fields];
      const t = idx + dir;
      if (t < 0 || t >= fields.length) return f;
      [fields[idx], fields[t]] = [fields[t], fields[idx]];
      return { ...f, fields };
    });
  };
  const removeField = (idx) => setForm(f => ({ ...f, fields: f.fields.filter((_, i) => i !== idx) }));
  const addField = () => setForm(f => ({ ...f, fields: [...f.fields, newField()] }));

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Create reusable forms with text, radio, dropdown, yes/no, rating and more.</p>
        <button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> New Template</button>
      </div>

      <div className="card mt-4">
        <Table loading={loading} headers={['Template', 'Fields', 'Campaigns', 'Status', 'Created', 'Actions']}>
          {items.length === 0 && !loading ? (
            <tr><td colSpan={6}><Empty icon={FileText} title="No templates yet" desc="Create your first enquiry template to gather feedback from customers." action={<button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> New Template</button>} /></td></tr>
          ) : items.map(t => (
            <tr key={t.id} className="table-row">
              <td className="py-3 pr-4">
                <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                <p className="text-xs text-gray-400 truncate max-w-[260px] mt-0.5">{t.description || '—'}</p>
              </td>
              <td className="py-3 pr-4"><span className="badge badge-blue">{(t.fields || []).length} field{(t.fields || []).length !== 1 ? 's' : ''}</span></td>
              <td className="py-3 pr-4 text-sm text-gray-600">{t._count?.campaigns ?? 0}</td>
              <td className="py-3 pr-4">{t.isActive ? <StatusBadge status="active" /> : <StatusBadge status="draft" />}</td>
              <td className="py-3 pr-4 text-xs text-gray-400">{new Date(t.createdAt).toLocaleDateString()}</td>
              <td className="py-3">
                <div className="flex gap-1.5">
                  <button className="btn-ghost text-xs px-2 py-1" onClick={() => openEdit(t.id)}>Edit</button>
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500 hover:bg-red-50" onClick={() => setDelConfirm({ id: t.id })}><Trash2 size={14} /></button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} title={editing ? 'Edit Template' : 'New Template'}
        width="max-w-2xl"
        footer={<>
          <button className="btn-secondary flex-1" onClick={() => setDrawer(false)}>Cancel</button>
          <button className="btn-primary flex-1" onClick={save} disabled={saving}>{saving ? 'Saving...' : (editing ? 'Save Changes' : 'Create Template')}</button>
        </>}>
        <Field label="Template Name" required>
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Product Feedback Survey" />
        </Field>
        <Field label="Description">
          <input className="input" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Internal note" />
        </Field>
        <Field label="Intro message" hint="First message sent to the customer">
          <textarea className="input resize-none h-20" value={form.introMessage} onChange={e => setForm(f => ({ ...f, introMessage: e.target.value }))} placeholder="We'd love your feedback! Please answer a few quick questions 👇" />
        </Field>
        <Field label="Thank-you message" hint="Sent after the final answer">
          <textarea className="input resize-none h-20" value={form.endMessage} onChange={e => setForm(f => ({ ...f, endMessage: e.target.value }))} placeholder="🙏 Thank you for your response!" />
        </Field>

        <div className="mt-2">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-gray-800">Form Fields</p>
            <button className="btn-secondary text-xs flex items-center gap-1.5" onClick={addField}><Plus size={14} /> Add Field</button>
          </div>
          <div className="space-y-3">
            {form.fields.map((f, idx) => (
              <FieldEditor key={f.id} field={f} idx={idx} total={form.fields.length}
                onChange={(patch) => updateField(idx, patch)}
                onMove={(dir) => moveField(idx, dir)}
                onRemove={() => removeField(idx)} />
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 mt-4 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} />
          <span>Active (available for new campaigns)</span>
        </label>
      </Drawer>

      <Confirm open={!!delConfirm} onClose={() => setDelConfirm(null)} onConfirm={() => del(delConfirm.id)} title="Delete Template" message="Delete this template? If it was used in campaigns, it will be archived instead." danger />
    </>
  );
}

function FieldEditor({ field, idx, total, onChange, onMove, onRemove }) {
  const needsOptions = field.type === 'radio' || field.type === 'dropdown';
  const typeMeta = FIELD_TYPES.find(t => t.value === field.type) || FIELD_TYPES[0];
  const TypeIcon = typeMeta.icon;
  return (
    <div className="border border-gray-100 rounded-xl p-3 bg-gray-50/40">
      <div className="flex items-center gap-2 mb-2">
        <span className="w-6 h-6 rounded bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center justify-center">{idx + 1}</span>
        <TypeIcon size={14} className="text-gray-400" />
        <p className="text-xs font-medium text-gray-500 flex-1">{typeMeta.label}</p>
        <button className="btn-icon text-gray-300" onClick={() => onMove(-1)} disabled={idx === 0} title="Move up"><ChevronUp size={14} /></button>
        <button className="btn-icon text-gray-300" onClick={() => onMove(1)} disabled={idx === total - 1} title="Move down"><ChevronDown size={14} /></button>
        <button className="btn-icon text-red-400 hover:bg-red-50" onClick={onRemove} title="Remove"><X size={14} /></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input className="input col-span-2" placeholder="Question / label" value={field.label} onChange={e => onChange({ label: e.target.value })} />
        <select className="input" value={field.type} onChange={e => onChange({ type: e.target.value, options: [] })}>
          {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={field.required !== false} onChange={e => onChange({ required: e.target.checked })} />
          Required
        </label>
      </div>
      {needsOptions && (
        <div className="mt-2">
          <p className="text-xs text-gray-500 mb-1">Options (one per line)</p>
          <textarea className="input h-20 font-mono text-xs resize-none" placeholder="Option A&#10;Option B&#10;Option C"
            value={(field.options || []).join('\n')}
            onChange={e => onChange({ options: e.target.value.split('\n').map(s => s.trim()).filter(Boolean) })} />
          {field.type === 'radio' && (field.options || []).length > 3 && (
            <p className="text-xs text-amber-600 mt-1">More than 3 options — will be sent as a list instead of buttons.</p>
          )}
        </div>
      )}
      {(field.type === 'text' || field.type === 'textarea' || field.type === 'number') && (
        <input className="input mt-2 text-sm" placeholder="Placeholder hint (optional)" value={field.placeholder || ''} onChange={e => onChange({ placeholder: e.target.value })} />
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  Campaigns Tab
// ════════════════════════════════════════════════════════════════════════════
function CampaignsTab() {
  const [items, setItems] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [form, setForm] = useState({
    templateId: '', name: '',
    targetType: 'all', targetCustomerIds: [], targetTag: '', targetSegment: 'all',
  });
  const [sending, setSending] = useState(null);
  const [sendConfirm, setSendConfirm] = useState(null);
  const [delConfirm, setDelConfirm] = useState(null);
  const [previewCount, setPreviewCount] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b, c] = await Promise.all([
        api.get('/enquiry/campaigns'),
        api.get('/enquiry/templates'),
        api.get('/customers').catch(() => ({ data: [] })),
      ]);
      setItems(a.data);
      setTemplates(b.data.filter(t => t.isActive !== false));
      const list = Array.isArray(c.data) ? c.data : (c.data?.customers || []);
      setCustomers(list);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setForm({ templateId: '', name: '', targetType: 'all', targetCustomerIds: [], targetTag: '', targetSegment: 'all' });
    setPreviewCount(null);
    setDrawer(true);
  };

  const previewTargets = async () => {
    try {
      const { data } = await api.post('/enquiry/preview-recipients', {
        targetType: form.targetType,
        targetCustomerIds: form.targetCustomerIds,
        targetTag: form.targetTag,
        targetSegment: form.targetSegment,
      });
      setPreviewCount(data.count);
    } catch { toast.error('Preview failed'); }
  };

  const save = async () => {
    if (!form.templateId) return toast.error('Choose a template');
    if (form.targetType === 'individual' && !form.targetCustomerIds.length) return toast.error('Pick at least one customer');
    if (form.targetType === 'tag' && !form.targetTag.trim()) return toast.error('Enter a tag');
    setSaving(true);
    try {
      await api.post('/enquiry/campaigns', form);
      toast.success('Campaign created');
      setDrawer(false);
      load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const send = async (id) => {
    setSending(id);
    try {
      await api.post(`/enquiry/campaigns/${id}/send`);
      toast.success('Sending started — responses will arrive as customers reply.');
      load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSending(null); }
  };

  const del = async (id) => {
    try { await api.delete(`/enquiry/campaigns/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const allTags = useMemo(() => {
    const s = new Set();
    customers.forEach(c => (c.tags || []).forEach(t => s.add(t)));
    return [...s];
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers.slice(0, 100);
    return customers.filter(c => (c.name || '').toLowerCase().includes(q) || (c.phone || '').includes(q)).slice(0, 100);
  }, [customers, search]);

  const toggleCustomer = (id) => setForm(f => ({
    ...f,
    targetCustomerIds: f.targetCustomerIds.includes(id)
      ? f.targetCustomerIds.filter(x => x !== id)
      : [...f.targetCustomerIds, id],
  }));

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Send a template to a group of customers. Responses show up in the Responses tab.</p>
        <button className="btn-primary flex items-center gap-2" onClick={openNew} disabled={templates.length === 0}>
          <Plus size={16} /> New Campaign
        </button>
      </div>

      <div className="card mt-4">
        <Table loading={loading} headers={['Campaign', 'Template', 'Target', 'Sent', 'Responses', 'Status', 'Date', 'Actions']}>
          {items.length === 0 && !loading ? (
            <tr><td colSpan={8}><Empty icon={Send} title="No campaigns yet" desc="Create a campaign to blast a template to customers." /></td></tr>
          ) : items.map(c => (
            <tr key={c.id} className="table-row">
              <td className="py-3 pr-4"><p className="text-sm font-semibold text-gray-900">{c.name || '—'}</p></td>
              <td className="py-3 pr-4 text-sm text-gray-600">{c.template?.name || '—'}</td>
              <td className="py-3 pr-4">
                <span className="badge badge-blue capitalize">{c.targetType}{c.targetType === 'tag' && c.targetTag ? `: ${c.targetTag}` : ''}{c.targetType === 'segment' && c.targetSegment ? `: ${c.targetSegment}` : ''}</span>
              </td>
              <td className="py-3 pr-4 text-sm"><span className="font-medium text-emerald-600">{c.totalSent}</span><span className="text-gray-400 text-xs"> / {c.totalRecipients}</span></td>
              <td className="py-3 pr-4 text-sm font-medium text-gray-800">{c.totalCompleted} <span className="text-xs text-gray-400">({c.totalResponses})</span></td>
              <td className="py-3 pr-4"><StatusBadge status={c.status} /></td>
              <td className="py-3 pr-4 text-xs text-gray-400">{c.sentAt ? new Date(c.sentAt).toLocaleDateString() : new Date(c.createdAt).toLocaleDateString()}</td>
              <td className="py-3">
                <div className="flex gap-1.5">
                  {c.status === 'draft' && (
                    <button className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1" onClick={() => setSendConfirm(c)} disabled={sending === c.id}>
                      {sending === c.id ? 'Sending...' : <><Send size={12} /> Send</>}
                    </button>
                  )}
                  <a className="btn-ghost text-xs px-2 py-1 text-emerald-600 hover:bg-emerald-50" href={`/api/enquiry/campaigns/${c.id}/export.csv`} target="_blank" rel="noreferrer" title="Export CSV"><Download size={14} /></a>
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500 hover:bg-red-50" onClick={() => setDelConfirm({ id: c.id })}><Trash2 size={14} /></button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} title="New Campaign" width="max-w-2xl"
        footer={<>
          <button className="btn-secondary flex-1" onClick={() => setDrawer(false)}>Cancel</button>
          <button className="btn-primary flex-1" onClick={save} disabled={saving}>{saving ? 'Creating...' : 'Create Draft'}</button>
        </>}>
        <Field label="Template" required>
          <select className="input" value={form.templateId} onChange={e => setForm(f => ({ ...f, templateId: e.target.value }))}>
            <option value="">-- Choose a template --</option>
            {templates.map(t => <option key={t.id} value={t.id}>{t.name} ({(t.fields || []).length} fields)</option>)}
          </select>
          {templates.length === 0 && <p className="text-xs text-red-500 mt-1">No active templates. Create one in the Templates tab first.</p>}
        </Field>

        <Field label="Campaign name">
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. April Feedback Drive" />
        </Field>

        <Field label="Target audience" required>
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: 'all',        label: 'All customers',  icon: Users },
              { value: 'segment',    label: 'Segment',        icon: Sparkles },
              { value: 'tag',        label: 'By tag',         icon: TagIcon },
              { value: 'individual', label: 'Pick customers', icon: UserIcon },
            ].map(opt => {
              const OptIcon = opt.icon;
              return (
                <label key={opt.value} className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 cursor-pointer ${form.targetType === opt.value ? 'border-emerald-400 bg-emerald-50' : 'border-gray-100 hover:border-gray-200'}`}>
                  <input type="radio" name="target" value={opt.value} checked={form.targetType === opt.value} onChange={e => { setForm(f => ({ ...f, targetType: e.target.value })); setPreviewCount(null); }} className="hidden" />
                  <OptIcon size={14} className="text-gray-500" />
                  <span className="text-sm">{opt.label}</span>
                </label>
              );
            })}
          </div>
        </Field>

        {form.targetType === 'segment' && (
          <Field label="Segment">
            <select className="input" value={form.targetSegment} onChange={e => setForm(f => ({ ...f, targetSegment: e.target.value }))}>
              {SEGMENT_PRESETS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </Field>
        )}

        {form.targetType === 'tag' && (
          <Field label="Tag">
            {allTags.length > 0 ? (
              <select className="input" value={form.targetTag} onChange={e => setForm(f => ({ ...f, targetTag: e.target.value }))}>
                <option value="">-- pick a tag --</option>
                {allTags.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            ) : (
              <input className="input" value={form.targetTag} onChange={e => setForm(f => ({ ...f, targetTag: e.target.value }))} placeholder="Enter tag name (e.g. vip)" />
            )}
          </Field>
        )}

        {form.targetType === 'individual' && (
          <Field label={`Customers (${form.targetCustomerIds.length} selected)`}>
            <input className="input mb-2" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} />
            <div className="border border-gray-100 rounded-xl max-h-64 overflow-y-auto divide-y divide-gray-50">
              {filteredCustomers.map(c => (
                <label key={c.id} className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={form.targetCustomerIds.includes(c.id)} onChange={() => toggleCustomer(c.id)} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{c.name || 'Unknown'}</p>
                    <p className="text-xs text-gray-400 truncate">{c.phone}</p>
                  </div>
                </label>
              ))}
              {filteredCustomers.length === 0 && <p className="text-xs text-gray-400 p-4 text-center">No customers found</p>}
            </div>
          </Field>
        )}

        <div className="flex items-center gap-2 p-3 bg-emerald-50/40 border border-emerald-100 rounded-xl">
          <button className="btn-secondary text-xs" onClick={previewTargets}>Preview recipients</button>
          {previewCount !== null && <p className="text-sm text-emerald-800 font-medium">{previewCount} customer{previewCount !== 1 ? 's' : ''} will receive this</p>}
        </div>
      </Drawer>

      <Confirm open={!!sendConfirm} onClose={() => setSendConfirm(null)} onConfirm={() => { send(sendConfirm.id); setSendConfirm(null); }}
        title="Send Enquiry Campaign" message={`Send "${sendConfirm?.name}" to all targeted customers now? This will send real WhatsApp messages.`} />
      <Confirm open={!!delConfirm} onClose={() => setDelConfirm(null)} onConfirm={() => del(delConfirm.id)} title="Delete Campaign" message="Delete this campaign and all its responses?" danger />
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  Responses Tab
// ════════════════════════════════════════════════════════════════════════════
function ResponsesTab() {
  const [items, setItems] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([
        api.get('/enquiry/responses', { params: filter ? { campaignId: filter } : {} }),
        api.get('/enquiry/campaigns'),
      ]);
      setItems(a.data);
      setCampaigns(b.data);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const templateForCampaign = (cid) => {
    const c = campaigns.find(x => x.id === cid);
    return c?.template || null;
  };

  return (
    <>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <select className="input max-w-xs" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All campaigns</option>
          {campaigns.map(c => <option key={c.id} value={c.id}>{c.name || '(unnamed)'} — {c.template?.name}</option>)}
        </select>
        {filter && (
          <a className="btn-secondary text-xs flex items-center gap-1" href={`/api/enquiry/campaigns/${filter}/export.csv`} target="_blank" rel="noreferrer">
            <Download size={14} /> Export CSV
          </a>
        )}
      </div>

      <div className="card mt-4">
        <Table loading={loading} headers={['Customer', 'Campaign', 'Progress', 'Status', 'Started', '']}>
          {items.length === 0 && !loading ? (
            <tr><td colSpan={6}><Empty icon={ClipboardList} title="No responses yet" desc="Once customers reply to your enquiry, responses will appear here." /></td></tr>
          ) : items.map(r => (
            <tr key={r.id} className="table-row">
              <td className="py-3 pr-4">
                <p className="text-sm font-semibold text-gray-900">{r.customer?.name || 'Unknown'}</p>
                <p className="text-xs text-gray-400">{r.customer?.phone}</p>
              </td>
              <td className="py-3 pr-4 text-sm text-gray-600">{r.campaign?.name || '—'}</td>
              <td className="py-3 pr-4 text-sm text-gray-600">{Object.keys(r.answers || {}).length} answered</td>
              <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
              <td className="py-3 pr-4 text-xs text-gray-400">{new Date(r.startedAt).toLocaleString()}</td>
              <td className="py-3">
                <button className="btn-ghost text-xs px-2 py-1" onClick={() => setView({ response: r, template: templateForCampaign(r.campaignId) })}>
                  <Eye size={14} />
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </div>

      <Modal open={!!view} onClose={() => setView(null)} title={`${view?.response?.customer?.name || 'Response'} — ${view?.response?.campaign?.name || ''}`} size="md">
        {view && (
          <div className="space-y-3">
            {(view.template?.fields || []).map((f) => {
              const val = view.response.answers?.[f.id];
              return (
                <div key={f.id} className="border border-gray-100 rounded-lg p-3">
                  <p className="text-xs text-gray-400 mb-0.5">{f.label}</p>
                  <p className="text-sm text-gray-900 font-medium">{val == null || val === '' ? <span className="text-gray-300 italic">No answer</span> : String(val)}</p>
                </div>
              );
            })}
            {(!view.template?.fields || view.template.fields.length === 0) && (
              <pre className="text-xs bg-gray-50 rounded p-3 overflow-auto">{JSON.stringify(view.response.answers, null, 2)}</pre>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
