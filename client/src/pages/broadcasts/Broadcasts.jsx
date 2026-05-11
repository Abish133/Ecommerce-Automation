import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuthStore from '../../store/authStore';
import { Drawer, Field, Empty, Table, StatusBadge, Confirm } from '../../components/ui';
import { 
  Megaphone, CheckCircle2, Clock, FileText, Plus, 
  Users, UserPlus, Star, Sparkles, Send, Trash2, 
  Calendar, AlertTriangle 
} from 'lucide-react';

export default function Broadcasts() {
  const { hasFeature } = useAuthStore();
  const [broadcasts, setBroadcasts] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [msgType, setMsgType] = useState('text'); // text | template
  const [form, setForm] = useState({ name: '', message: '', segment: 'all', scheduledAt: '', templateName: '' });
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [delConfirm, setDelConfirm] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [charCount, setCharCount] = useState(0);

  const canAI = hasFeature('ai_responses') || hasFeature('broadcasts');

  const load = useCallback(async () => {
    setLoading(true);
    try { 
      const [resB, resT] = await Promise.all([api.get('/broadcasts'), api.get('/templates')]);
      setBroadcasts(resB.data);
      setTemplates(resT.data);
    }
    catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setForm({ name: '', message: '', segment: 'all', scheduledAt: '', templateName: '' });
    setMsgType('text');
    setAiTopic('');
    setCharCount(0);
    setDrawerOpen(true);
  };

  const save = async () => {
    if (!form.name || !form.message) return toast.error('Name and message required');
    setSaving(true);
    try {
      await api.post('/broadcasts', form);
      toast.success('Broadcast created!');
      setDrawerOpen(false);
      load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const send = async (id) => {
    setSending(id);
    try {
      await api.post(`/broadcasts/${id}/send`);
      toast.success('Broadcast sent!');
      load();
    } catch (e) { toast.error(e.error || 'Failed to send'); }
    finally { setSending(null); }
  };

  const del = async (id) => {
    try { await api.delete(`/broadcasts/${id}`); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const aiSuggest = async () => {
    if (!aiTopic.trim()) return toast.error('Enter a topic first');
    setAiLoading(true);
    try {
      const { data } = await api.post('/broadcasts/ai-suggest', {
        topic: aiTopic,
        segment: form.segment,
        businessName: '',
      });
      setForm(f => ({ ...f, message: data.message }));
      setCharCount(data.message.length);
      toast.success('AI message generated! ✨');
    } catch (e) { toast.error(e.error || 'AI suggest failed'); }
    finally { setAiLoading(false); }
  };

  const SEGMENTS = [
    { value: 'all', label: 'All Customers', Icon: Users, desc: 'Send to everyone' },
    { value: 'new', label: 'New Customers', Icon: UserPlus, desc: 'First-time customers only' },
    { value: 'returning', label: 'Returning Customers', Icon: Star, desc: 'Loyal returning customers' },
  ];

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Broadcasts</h1>
          <p className="text-sm text-gray-400">Send bulk WhatsApp messages to your customers</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> New Broadcast</button>
      </div>

      {/* Stats row */}
      {broadcasts.length > 0 && (
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: 'Total Broadcasts', val: broadcasts.length, Icon: Megaphone },
            { label: 'Messages Sent', val: broadcasts.reduce((a, b) => a + b.totalSent, 0), Icon: CheckCircle2 },
            { label: 'Scheduled', val: broadcasts.filter(b => b.status === 'scheduled').length, Icon: Clock },
            { label: 'Drafts', val: broadcasts.filter(b => b.status === 'draft').length, Icon: FileText },
          ].map(s => (
            <div key={s.label} className="card py-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-50 rounded-lg text-gray-400">
                  <s.Icon size={20} />
                </div>
                <div><p className="text-xl font-bold text-gray-900">{s.val}</p><p className="text-xs text-gray-400">{s.label}</p></div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <Table loading={loading} headers={['Name & Preview', 'Segment', 'Status', 'Sent', 'Failed', 'Date', 'Actions']}>
          {broadcasts.length === 0 && !loading ? (
            <tr><td colSpan={7}><Empty Icon={Megaphone} title="No broadcasts yet" desc="Create your first broadcast to message customers at scale" action={<button className="btn-primary flex items-center gap-2" onClick={openNew}><Plus size={16} /> Create Broadcast</button>} /></td></tr>
          ) : broadcasts.map(b => (
            <tr key={b.id} className="table-row">
              <td className="py-3 pr-4">
                <p className="text-sm font-semibold text-gray-900">{b.name} {b.templateName && <span className="ml-2 text-[10px] bg-purple-100 text-purple-700 font-bold px-1.5 py-0.5 rounded uppercase">Template</span>}</p>
                <p className="text-xs text-gray-400 truncate max-w-[220px] mt-0.5">{b.message?.substring(0, 60)}...</p>
              </td>
              <td className="py-3 pr-4"><span className="badge badge-blue">{b.segment}</span></td>
              <td className="py-3 pr-4"><StatusBadge status={b.status} /></td>
              <td className="py-3 pr-4"><span className="text-sm font-medium text-emerald-600">{b.totalSent}</span></td>
              <td className="py-3 pr-4"><span className={`text-sm font-medium ${b.totalFailed > 0 ? 'text-red-500' : 'text-gray-400'}`}>{b.totalFailed}</span></td>
              <td className="py-3 pr-4 text-xs text-gray-400">{b.sentAt ? new Date(b.sentAt).toLocaleDateString() : b.scheduledAt ? <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(b.scheduledAt).toLocaleDateString()}</span> : '—'}</td>
              <td className="py-3">
                <div className="flex gap-1.5">
                  {(b.status === 'draft' || b.status === 'scheduled') && (
                    <button className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5" onClick={() => setConfirm({ id: b.id, name: b.name })} disabled={sending === b.id}>
                      {sending === b.id ? <span className="animate-pulse">Sending...</span> : <><Send size={12} /> Send</>}
                    </button>
                  )}
                  <button className="btn-ghost text-xs px-2 py-1 text-red-500 hover:bg-red-50" onClick={() => setDelConfirm({ id: b.id })}><Trash2 size={14} /></button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </div>

      {/* Create Drawer */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="New Broadcast"
        footer={<><button className="btn-secondary flex-1" onClick={() => setDrawerOpen(false)}>Cancel</button><button className="btn-primary flex-1" onClick={save} disabled={saving}>{saving ? 'Creating...' : 'Create Broadcast'}</button></>}>

        <Field label="Broadcast Name" required>
          <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Diwali Sale 2024" />
        </Field>

        <Field label="Target Audience">
          <div className="grid gap-2">
            {SEGMENTS.map(s => (
              <label key={s.value} className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${form.segment === s.value ? 'border-emerald-400 bg-emerald-50' : 'border-gray-100 hover:border-gray-200'}`}>
                <input type="radio" name="segment" value={s.value} checked={form.segment === s.value} onChange={e => setForm(f => ({ ...f, segment: e.target.value }))} className="mt-1" />
                <div className="p-2 bg-gray-50 rounded-lg text-gray-400">
                  <s.Icon size={16} />
                </div>
                <div><p className="text-sm font-medium text-gray-800">{s.label}</p><p className="text-xs text-gray-400">{s.desc}</p></div>
              </label>
            ))}
          </div>
        </Field>

        <Field label="Message Type">
          <select className="input" value={msgType} onChange={e => {
            setMsgType(e.target.value);
            setForm(f => ({ ...f, templateName: '', message: '' }));
            setCharCount(0);
          }}>
            <option value="text">Custom Text (Inside 24hr window)</option>
            <option value="template">WhatsApp Template (Anytime)</option>
          </select>
        </Field>

        {msgType === 'text' && (
          <>
            {/* AI Suggest */}
            <div className="border border-dashed border-emerald-200 rounded-xl p-3 bg-emerald-50/50">
              <div className="flex items-center gap-2 mb-2 text-emerald-800">
                <Sparkles size={18} />
                <p className="text-sm font-semibold">AI Message Generator</p>
                {!canAI && <span className="badge badge-yellow text-[10px]">Growth+ plan</span>}
              </div>
              {canAI ? (
                <div className="flex gap-2">
                  <input className="input text-sm flex-1" value={aiTopic} onChange={e => setAiTopic(e.target.value)} placeholder="e.g. Diwali sale 40% off, New arrivals, Weekend offer..." onKeyDown={e => e.key === 'Enter' && aiSuggest()} />
                  <button className="btn-primary text-xs px-3 flex-shrink-0 flex items-center gap-2" onClick={aiSuggest} disabled={aiLoading}>
                    {aiLoading ? <span className="animate-pulse">...</span> : <><Sparkles size={14} /> Generate</>}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-gray-400">Upgrade to Growth plan to generate AI broadcast messages automatically.</p>
              )}
            </div>

            <Field label="Message" required hint={`${charCount}/1000 characters`}>
              <textarea className="input resize-none h-32 font-mono text-xs leading-relaxed" value={form.message}
                onChange={e => { setForm(f => ({ ...f, message: e.target.value })); setCharCount(e.target.value.length); }}
                placeholder="Type your WhatsApp message here..." />
            </Field>
          </>
        )}

        {msgType === 'template' && (
          <Field label="Select Template" required>
            <select className="input" value={form.templateName} onChange={e => {
              const t = templates.find(x => x.name === e.target.value);
              const body = t?.components?.find(c => c.type === 'BODY')?.text || '';
              setForm(f => ({ ...f, templateName: t ? t.name : '', message: body }));
            }}>
              <option value="">-- Choose Template --</option>
              {templates.map(t => <option key={t.id} value={t.name}>{t.name} ({t.language})</option>)}
            </select>
            {templates.length === 0 && <p className="text-xs text-red-500 mt-1">No templates found. Go to Templates page to add one.</p>}
          </Field>
        )}

        {form.message && (
          <div className="bg-[#dcf8c6] rounded-2xl rounded-tl-sm p-3 text-sm text-gray-800 font-sans whitespace-pre-wrap border border-[#b7e4a0] text-xs">
            <p className="text-[10px] text-gray-400 mb-1 font-medium">Message Preview</p>
            {form.message}
          </div>
        )}

        <Field label="Schedule (optional)" hint="Leave empty to send manually">
          <input className="input" type="datetime-local" value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} />
        </Field>

        <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs text-amber-700 flex items-start gap-2">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span><strong>Compliance Notice:</strong> Broadcasts send real WhatsApp messages. Always comply with WhatsApp Business policies. Avoid sending promotional messages outside permitted hours.</span>
        </div>
      </Drawer>

      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => send(confirm.id)} title="Send Broadcast" message={`Send "${confirm?.name}" to all selected customers now? This cannot be undone.`} />
      <Confirm open={!!delConfirm} onClose={() => setDelConfirm(null)} onConfirm={() => del(delConfirm.id)} title="Delete Broadcast" message="Delete this broadcast permanently?" danger />
    </div>
  );
}
