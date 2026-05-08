import { Fragment } from 'react';
import { X, ChevronLeft, ChevronRight, Package, AlertCircle, CheckCircle, XCircle, Info, ShoppingCart, Users, IndianRupee, Calendar, Hand, AlertTriangle, Headphones, Settings, User, Search, Smartphone, Briefcase, Shield, Banknote, Tag } from 'lucide-react';

// ── SPINNER ──────────────────────────────────────────────────────────────────
export function Spinner({ size = 'md', color = 'emerald' }) {
  const s = { sm: 'w-4 h-4 border-2', md: 'w-6 h-6 border-2', lg: 'w-10 h-10 border-[3px]' };
  const c = { emerald: 'border-emerald-500', gray: 'border-gray-400', white: 'border-white' };
  return <div className={`${s[size]} ${c[color]} border-t-transparent rounded-full animate-spin`} />;
}

// ── DRAWER ───────────────────────────────────────────────────────────────────
export function Drawer({ open, onClose, title, children, footer, width = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <Fragment>
      <div className="drawer-overlay animate-fade-in" onClick={onClose} />
      <div className={`drawer animate-slide-in-right ${width}`}>
        <div className="drawer-header">
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="btn-icon text-gray-400 hover:text-gray-600"><X size={16} /></button>
        </div>
        <div className="drawer-body space-y-4">{children}</div>
        {footer && <div className="drawer-footer">{footer}</div>}
      </div>
    </Fragment>
  );
}

// ── MODAL ────────────────────────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  if (!open) return null;
  const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-3xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className={`relative bg-white rounded-2xl shadow-2xl w-full ${sizes[size]} animate-scale-in max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
          <h3 className="font-semibold text-gray-900">{title}</h3>
          <button onClick={onClose} className="btn-icon text-gray-400"><X size={16} /></button>
        </div>
        <div className="px-6 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end flex-shrink-0">{footer}</div>}
      </div>
    </div>
  );
}

// ── FIELD ────────────────────────────────────────────────────────────────────
export function Field({ label, required, error, children, hint, className = '' }) {
  return (
    <div className={className}>
      {label && <label className="label">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>}
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

// ── EMPTY STATE ──────────────────────────────────────────────────────────────
export function Empty({ icon: Icon = Package, title, desc, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center px-4">
      <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
        {typeof Icon === 'string' ? <span className="text-2xl">{Icon}</span> : <Icon size={24} className="text-gray-400" />}
      </div>
      <h3 className="font-semibold text-gray-800 mb-1.5">{title}</h3>
      <p className="text-sm text-gray-400 max-w-xs leading-relaxed">{desc}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ── TABLE ────────────────────────────────────────────────────────────────────
export function Table({ headers, children, loading }) {
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full min-w-full">
        <thead>
          <tr className="border-b border-gray-100">
            {headers.map((h, i) => (
              <th key={i} className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wider pb-3 pr-4 first:pl-0 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={headers.length}><div className="flex justify-center py-12"><Spinner /></div></td></tr>
          ) : children}
        </tbody>
      </table>
    </div>
  );
}

// ── CONFIRM DIALOG ────────────────────────────────────────────────────────────
export function Confirm({ open, onClose, onConfirm, title, message, danger = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-scale-in">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-4 ${danger ? 'bg-red-50' : 'bg-amber-50'}`}>
          {danger ? <XCircle size={20} className="text-red-500" /> : <AlertCircle size={20} className="text-amber-500" />}
        </div>
        <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-sm text-gray-500 mb-5">{message}</p>
        <div className="flex gap-3">
          <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
          <button className={`flex-1 ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>Confirm</button>
        </div>
      </div>
    </div>
  );
}

// ── PAGINATION ───────────────────────────────────────────────────────────────
export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-2">
      <p className="text-sm text-gray-400">Page {page} of {pages}</p>
      <div className="flex gap-2">
        <button className="btn-secondary text-xs px-3 py-2 flex items-center gap-1" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={14} /> Prev
        </button>
        <button className="btn-secondary text-xs px-3 py-2 flex items-center gap-1" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ── STATUS BADGE ─────────────────────────────────────────────────────────────
const STATUS_MAP = {
  pending:    { cls: 'badge-yellow', label: 'Pending' },
  confirmed:  { cls: 'badge-blue',   label: 'Confirmed' },
  processing: { cls: 'badge-purple', label: 'Processing' },
  shipped:    { cls: 'badge-blue',   label: 'Shipped' },
  delivered:  { cls: 'badge-green',  label: 'Delivered' },
  cancelled:  { cls: 'badge-red',    label: 'Cancelled' },
  returned:   { cls: 'badge-orange', label: 'Returned' },
  paid:       { cls: 'badge-green',  label: 'Paid' },
  failed:     { cls: 'badge-red',    label: 'Failed' },
  refunded:   { cls: 'badge-gray',   label: 'Refunded' },
  active:     { cls: 'badge-green',  label: 'Active' },
  inactive:   { cls: 'badge-gray',   label: 'Inactive' },
  scheduled:  { cls: 'badge-blue',   label: 'Scheduled' },
  completed:  { cls: 'badge-green',  label: 'Completed' },
  draft:      { cls: 'badge-gray',   label: 'Draft' },
  sent:       { cls: 'badge-green',  label: 'Sent' },
  waiting:    { cls: 'badge-yellow', label: 'Waiting' },
  approved:   { cls: 'badge-green',  label: 'Approved' },
  picked:     { cls: 'badge-blue',   label: 'Picked' },
  requested:  { cls: 'badge-yellow', label: 'Requested' },
  dispatched: { cls: 'badge-blue',   label: 'Dispatched' },
  refunded_r: { cls: 'badge-gray',   label: 'Refunded' },
};

export function StatusBadge({ status }) {
  const cfg = STATUS_MAP[status] || { cls: 'badge-gray', label: status };
  return <span className={cfg.cls}>{cfg.label}</span>;
}

// ── ALERT ────────────────────────────────────────────────────────────────────
export function Alert({ type = 'info', children }) {
  const cfg = {
    info:    { cls: 'bg-blue-50 border-blue-200 text-blue-700',   Icon: Info },
    success: { cls: 'bg-emerald-50 border-emerald-200 text-emerald-700', Icon: CheckCircle },
    warning: { cls: 'bg-amber-50 border-amber-200 text-amber-700', Icon: AlertCircle },
    error:   { cls: 'bg-red-50 border-red-200 text-red-700',       Icon: XCircle },
  }[type];
  return (
    <div className={`flex items-start gap-2.5 p-3 rounded-xl border text-sm ${cfg.cls}`}>
      <cfg.Icon size={15} className="flex-shrink-0 mt-0.5" />
      <div>{children}</div>
    </div>
  );
}

// ── STAT CARD ────────────────────────────────────────────────────────────────
export function StatCard({ icon, label, value, sub, growth, iconBg = 'bg-gray-50', iconColor = 'text-gray-600' }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 ${iconBg} ${iconColor} rounded-xl flex items-center justify-center text-lg`}>
          {icon}
        </div>
        {growth !== undefined && (
          <div className={`flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded-lg ${growth >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
            {growth >= 0 ? '↑' : '↓'} {Math.abs(growth)}%
          </div>
        )}
      </div>
      <div className="mt-4">
        <p className="text-sm font-medium text-gray-400">{label}</p>
        <div className="flex items-baseline gap-2 mt-1">
          <h3 className="text-xl font-bold text-gray-900">{value}</h3>
        </div>
        {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
      </div>
    </div>
  );
}
