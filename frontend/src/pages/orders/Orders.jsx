import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import {
  ShoppingCart, Eye, Edit2, FileText, ChevronRight, RotateCcw,
  ArrowLeftRight, Package, CheckCircle, Truck, XCircle, Clock,
  RefreshCw, AlertTriangle, MessageSquare, CreditCard, History, Download,
} from 'lucide-react';
import { Drawer, Field, Empty, Spinner, Table, Confirm, StatusBadge, Pagination, Modal, Alert } from '../../components/ui';

const STATUS_OPTS = ['pending','confirmed','processing','shipped','delivered','cancelled','returned'];
const PAY_OPTS    = ['pending','paid','failed','refunded'];

const TRANSITIONS = {
  pending:    ['confirmed','cancelled'],
  confirmed:  ['processing','cancelled'],
  processing: ['shipped','cancelled'],
  shipped:    ['delivered','cancelled'],
  delivered:  ['returned'],
  cancelled:  [],
  returned:   [],
};

const STATUS_META = {
  pending:    { Icon: Clock,        color: 'text-amber-600',   bg: 'bg-amber-50 border-amber-200',   label: 'Pending'    },
  confirmed:  { Icon: CheckCircle,  color: 'text-blue-600',    bg: 'bg-blue-50 border-blue-200',     label: 'Confirmed'  },
  processing: { Icon: RefreshCw,    color: 'text-purple-600',  bg: 'bg-purple-50 border-purple-200', label: 'Processing' },
  shipped:    { Icon: Truck,        color: 'text-indigo-600',  bg: 'bg-indigo-50 border-indigo-200', label: 'Shipped'    },
  delivered:  { Icon: CheckCircle,  color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200',label:'Delivered'  },
  cancelled:  { Icon: XCircle,      color: 'text-red-600',     bg: 'bg-red-50 border-red-200',       label: 'Cancelled'  },
  returned:   { Icon: RotateCcw,    color: 'text-orange-600',  bg: 'bg-orange-50 border-orange-200', label: 'Returned'   },
};

const PAY_META = {
  pending:  { cls: 'badge-yellow', label: 'Pending'  },
  paid:     { cls: 'badge-green',  label: 'Paid'     },
  failed:   { cls: 'badge-red',    label: 'Failed'   },
  refunded: { cls: 'badge-gray',   label: 'Refunded' },
};

function OrderStatusBadge({ status }) {
  const m = STATUS_META[status] || STATUS_META.pending;
  return <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${m.bg} ${m.color}`}><m.Icon size={11} />{m.label}</span>;
}

function PayBadge({ status }) {
  const m = PAY_META[status] || PAY_META.pending;
  return <span className={m.cls}>{m.label}</span>;
}

function QuickAction({ order, onAdvance }) {
  const next = TRANSITIONS[order.status]?.[0];
  if (!next || next === 'cancelled') return null;
  const m = STATUS_META[next];
  return (
    <button onClick={() => onAdvance(order, next)}
      className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors font-medium">
      <m.Icon size={11} /> {m.label}
    </button>
  );
}

const CANCEL_REASONS   = ['Out of stock', 'Customer requested', 'Duplicate order', 'Payment failed', 'Fraud suspected', 'Other'];
const RETURN_REASONS   = ['Defective / Damaged', 'Wrong item received', 'Size / quality issue', 'Not as described', 'Changed mind', 'Other'];
const EXCHANGE_REASONS = ['Wrong size ordered', 'Want different colour', 'Want different style', 'Defective — need replacement', 'Other'];
const RETURN_STATUSES  = ['requested','approved','picked','refunded'];
const EXCHANGE_STATUSES= ['requested','approved','dispatched','completed'];

export default function Orders() {
  const [orders, setOrders]       = useState([]);
  const [loading, setLoading]     = useState(true);
  const [page, setPage]           = useState(1);
  const [pages, setPages]         = useState(1);
  const [total, setTotal]         = useState(0);
  const [search, setSearch]       = useState('');
  const [filterStatus, setFilter] = useState('');
  const [selected, setSelected]   = useState(null);
  const [detailOpen, setDetail]   = useState(false);
  const [createOpen, setCreate]   = useState(false);
  const [editOpen, setEdit]       = useState(false);
  const [quickUpdating, setQU]    = useState(null);
  const [invoiceLoading, setIL]   = useState(null);
  const [saving, setSaving]       = useState(false);
  const [products, setProducts]   = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activeTab, setTab]       = useState('status');
  const [statusForm, setStatusForm] = useState({ status:'', paymentStatus:'', cancelReason:'', returnReason:'', exchangeReason:'', trackingId:'', expectedDate:'', returnStatus:'', exchangeStatus:'', refundAmount:'', notes:'' });
  const [orderForm, setOrderForm] = useState({ customerId:'', items:[{ productId:'', quantity:1 }], paymentMethod:'cod', discount:0, tax:0, deliveryCharge:40, notes:'', deliveryAddress:'', deliveryName:'', deliveryPhone:'' });
  const [timeline, setTimeline] = useState([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkUpdating, setBulkUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = { page, limit:15, ...(search && {search}), ...(filterStatus && {status:filterStatus}) };
      const { data } = await api.get('/orders', { params: p });
      setOrders(data.orders); setPages(data.pages); setTotal(data.total);
    } catch { toast.error('Failed to load orders'); }
    finally { setLoading(false); }
  }, [page, search, filterStatus]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (createOpen) {
      Promise.all([api.get('/products', { params: { limit:200, isActive:'true' } }), api.get('/customers', { params: { limit:200 } })])
        .then(([p,c]) => { setProducts(p.data.products); setCustomers(c.data.customers); });
    }
  }, [createOpen]);

  const openEdit = (o) => {
    setSelected(o);
    setStatusForm({ status:o.status, paymentStatus:o.paymentStatus, cancelReason:'', returnReason:'', exchangeReason:'', trackingId:'', expectedDate:'', returnStatus: o.returnStatus||'', exchangeStatus: o.exchangeStatus||'', refundAmount: o.refundAmount||'', notes: '' });
    setTab('status');
    setEdit(true);
  };

  const quickAdvance = async (order, nextStatus) => {
    setQU(order.id);
    try {
      await api.put(`/orders/${order.id}/status`, { status: nextStatus, paymentStatus: nextStatus === 'delivered' && order.paymentMethod !== 'cod' ? 'paid' : order.paymentStatus });
      toast.success(`Marked as ${nextStatus} — customer notified via WhatsApp`);
      load();
    } catch (e) { toast.error(e.error || 'Failed to update'); }
    finally { setQU(null); }
  };

  const saveStatus = async () => {
    setSaving(true);
    try {
      await api.put(`/orders/${selected.id}/status`, statusForm);
      const terminal = ['cancelled','returned'].includes(statusForm.status);
      toast.success(`Updated${terminal ? ' — stock restocked' : ''} — customer notified via WhatsApp`);
      setEdit(false);
      load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const invoice = async (id) => {
    setIL(id);
    try {
      const { data } = await api.post(`/orders/${id}/invoice`);
      window.open(data.url, '_blank');
      toast.success('Invoice generated');
    } catch { toast.error('Failed to generate invoice'); }
    finally { setIL(null); }
  };

  const createOrder = async () => {
    if (!orderForm.customerId) return toast.error('Select a customer');
    if (orderForm.items.some(i => !i.productId)) return toast.error('Select all products');
    setSaving(true);
    try {
      await api.post('/orders', orderForm);
      toast.success('Order created — customer notified via WhatsApp');
      setCreate(false);
      setOrderForm({ customerId:'', items:[{ productId:'', quantity:1 }], paymentMethod:'cod', discount:0, tax:0, deliveryCharge:40, notes:'', deliveryAddress:'', deliveryName:'', deliveryPhone:'' });
      load();
    } catch (e) { toast.error(e.error || 'Failed'); }
    finally { setSaving(false); }
  };

  const addItem = () => setOrderForm(f => ({ ...f, items: [...f.items, { productId:'', quantity:1 }] }));
  const removeItem = (i) => setOrderForm(f => ({ ...f, items: f.items.filter((_,idx) => idx !== i) }));
  const updateItem = (i,k,v) => setOrderForm(f => { const items=[...f.items]; items[i]={...items[i],[k]:v}; return {...f,items}; });

  const calcTotal = () => {
    const sub = orderForm.items.reduce((acc,item) => {
      const p = products.find(p => p.id === item.productId);
      return acc + (p ? p.price * item.quantity : 0);
    }, 0);
    return sub - Number(orderForm.discount||0) + Number(orderForm.tax||0) + Number(orderForm.deliveryCharge||0);
  };

  const exportCSV = () => {
    const params = new URLSearchParams();
    if (filterStatus) params.set('status', filterStatus);
    window.open(`/api/orders/export?${params.toString()}`, '_blank');
  };

  const toggleSelect = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const toggleSelectAll = () => setSelectedIds(selectedIds.length === orders.length ? [] : orders.map(o => o.id));
  const bulkUpdate = async () => {
    if (!selectedIds.length || !bulkStatus) return toast.error('Select orders and a status');
    setBulkUpdating(true);
    try {
      const { data } = await api.put('/orders/bulk-status', { orderIds: selectedIds, status: bulkStatus });
      toast.success(`Updated ${data.updated} of ${data.total} orders`);
      setSelectedIds([]); setBulkStatus('');
      load();
    } catch (e) { toast.error(e.error || 'Bulk update failed'); }
    finally { setBulkUpdating(false); }
  };

  const allowedNext = selected ? TRANSITIONS[selected.status] || [] : [];
  const isClosed    = ['cancelled','returned'].includes(selected?.status);
  const isDelivered = selected?.status === 'delivered';

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="text-sm text-gray-400">{total} orders — status updates send WhatsApp notifications automatically</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary flex items-center gap-2" onClick={exportCSV}>
            <Download size={16} /> Export CSV
          </button>
          <button className="btn-primary flex items-center gap-2" onClick={() => setCreate(true)}>
            <ShoppingCart size={16} /> New Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-center">
        <input className="input max-w-xs" placeholder="Search order # or customer..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select className="input w-44" value={filterStatus} onChange={e => { setFilter(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          {STATUS_OPTS.map(s => <option key={s} value={s}>{STATUS_META[s]?.label || s}</option>)}
        </select>
        {filterStatus && <button onClick={() => setFilter('')} className="btn-ghost text-xs px-2">Clear</button>}
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-xl">
          <span className="text-sm font-medium text-blue-800">{selectedIds.length} order{selectedIds.length > 1 ? 's' : ''} selected</span>
          <select className="input text-sm py-1.5 w-44" value={bulkStatus} onChange={e => setBulkStatus(e.target.value)}>
            <option value="">Set status...</option>
            {['confirmed','processing','shipped','delivered','cancelled'].map(s => <option key={s} value={s}>{STATUS_META[s]?.label || s}</option>)}
          </select>
          <button className="btn-primary text-xs px-3 py-1.5" onClick={bulkUpdate} disabled={bulkUpdating || !bulkStatus}>{bulkUpdating ? 'Updating...' : 'Apply'}</button>
          <button className="btn-ghost text-xs px-2" onClick={() => setSelectedIds([])}>Clear</button>
        </div>
      )}

      {/* Table */}
      <div className="card">
        <Table loading={loading} headers={['', 'Order','Customer','Items','Total','Payment','Status','Next Step','Actions']}>
          {orders.length === 0 && !loading ? (
            <tr><td colSpan={9}><Empty icon={ShoppingCart} title="No orders yet" desc="Create your first order or wait for WhatsApp orders" action={<button className="btn-primary" onClick={() => setCreate(true)}>New Order</button>} /></td></tr>
          ) : orders.map(o => (
            <tr key={o.id} className="table-row">
              <td className="py-3 pr-2 pl-1">
                <input type="checkbox" checked={selectedIds.includes(o.id)} onChange={() => toggleSelect(o.id)} className="w-4 h-4 rounded border-gray-300 text-emerald-600" />
              </td>
              <td className="py-3 pr-3"><p className="text-sm font-medium text-gray-900">{o.orderNumber}</p><p className="text-xs text-gray-400">{new Date(o.createdAt).toLocaleDateString('en-IN')}</p></td>
              <td className="py-3 pr-3 text-sm text-gray-700">{o.customer?.name || o.customer?.phone}</td>
              <td className="py-3 pr-3 text-sm text-gray-600">{o.items?.length} item{o.items?.length !== 1 ? 's' : ''}</td>
              <td className="py-3 pr-3 font-semibold text-gray-900">₹{Number(o.total).toLocaleString('en-IN')}</td>
              <td className="py-3 pr-3"><PayBadge status={o.paymentStatus} /></td>
              <td className="py-3 pr-3"><OrderStatusBadge status={o.status} /></td>
              <td className="py-3 pr-3">
                {quickUpdating === o.id
                  ? <Spinner size="sm" />
                  : <QuickAction order={o} onAdvance={quickAdvance} />
                }
              </td>
              <td className="py-3">
                <div className="flex items-center gap-1">
                  <button className="btn-icon w-7 h-7" title="View" onClick={() => {
                    setSelected(o); setDetail(true);
                    // Fetch timeline
                    setTimelineLoading(true); setTimeline([]);
                    api.get(`/orders/${o.id}/timeline`).then(r => setTimeline(r.data)).catch(() => {}).finally(() => setTimelineLoading(false));
                  }}><Eye size={14} /></button>
                  {!isClosed && <button className="btn-icon w-7 h-7" title="Update" onClick={() => openEdit(o)}><Edit2 size={14} /></button>}
                  <button className="btn-icon w-7 h-7" title="Invoice" disabled={invoiceLoading === o.id} onClick={() => invoice(o.id)}>
                    {invoiceLoading === o.id ? <Spinner size="sm" /> : <FileText size={14} />}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} pages={pages} onChange={setPage} />
      </div>

      {/* ── ORDER DETAIL MODAL ───────────────────────────────────────────────── */}
      <Modal open={detailOpen} onClose={() => setDetail(false)} title={`Order ${selected?.orderNumber}`} size="lg">
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-xs text-gray-400 mb-1">Customer</p><p className="font-medium">{selected.customer?.name || selected.customer?.phone}</p><p className="text-xs text-gray-400">{selected.customer?.phone}</p></div>
              <div><p className="text-xs text-gray-400 mb-1">Date</p><p className="font-medium">{new Date(selected.createdAt).toLocaleString('en-IN')}</p></div>
              <div><p className="text-xs text-gray-400 mb-1">Payment</p><PayBadge status={selected.paymentStatus} /></div>
              <div><p className="text-xs text-gray-400 mb-1">Status</p><OrderStatusBadge status={selected.status} /></div>
            </div>
            {selected.deliveryName && (
              <div className="bg-gray-50 rounded-xl p-3 text-sm">
                <p className="text-xs text-gray-400 mb-1 font-medium">Delivery Details</p>
                <p className="font-medium">{selected.deliveryName}</p>
                {selected.deliveryPhone && <p className="text-gray-600">{selected.deliveryPhone}</p>}
                {selected.deliveryAddress && <p className="text-gray-600">{selected.deliveryAddress}</p>}
                {selected.trackingId && <p className="text-gray-600 mt-1">Tracking: <span className="font-medium">{selected.trackingId}</span></p>}
                {selected.expectedDelivery && <p className="text-gray-600">Expected: <span className="font-medium">{selected.expectedDelivery}</span></p>}
              </div>
            )}
            {selected.notes && (
              <div className="bg-blue-50 rounded-xl p-3 text-sm">
                <p className="text-xs text-blue-400 mb-1 font-medium">Order Notes</p>
                <p className="text-blue-700">{selected.notes}</p>
              </div>
            )}
            <div className="border-t pt-3">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Items</p>
              {selected.items?.map((item, i) => {
                const variants = [item.size, item.color, item.style].filter(Boolean).join(' / ');
                return (
                  <div key={i} className="flex justify-between py-2 text-sm border-b border-gray-50 last:border-0">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      {variants && <p className="text-xs text-gray-400">{variants}</p>}
                      <p className="text-xs text-gray-400">×{item.quantity} @ ₹{Number(item.price).toLocaleString('en-IN')}</p>
                    </div>
                    <p className="font-semibold">₹{Number(item.price * item.quantity).toLocaleString('en-IN')}</p>
                  </div>
                );
              })}
              <div className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>₹{Number(selected.subtotal).toLocaleString('en-IN')}</span></div>
                {selected.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-₹{Number(selected.discount).toLocaleString('en-IN')}</span></div>}
                {selected.tax > 0 && <div className="flex justify-between text-gray-500"><span>Tax</span><span>₹{Number(selected.tax).toLocaleString('en-IN')}</span></div>}
                {selected.deliveryCharge > 0 && <div className="flex justify-between text-gray-500"><span>Delivery</span><span>₹{Number(selected.deliveryCharge).toLocaleString('en-IN')}</span></div>}
                <div className="flex justify-between font-bold text-base pt-2 border-t"><span>Total</span><span>₹{Number(selected.total).toLocaleString('en-IN')}</span></div>
              </div>
            </div>
            {/* Return / Exchange status */}
            {(selected.returnStatus || selected.returnReason) && (
              <Alert type="warning"><strong>Return {selected.returnStatus && `— ${selected.returnStatus.toUpperCase()}`}:</strong> {selected.returnReason}</Alert>
            )}
            {(selected.exchangeStatus || selected.exchangeReason) && (
              <Alert type="info"><strong>Exchange {selected.exchangeStatus && `— ${selected.exchangeStatus.toUpperCase()}`}:</strong> {selected.exchangeReason}</Alert>
            )}
            {selected.cancelReason && <Alert type="error"><strong>Cancelled:</strong> {selected.cancelReason}</Alert>}

            {/* ── ORDER TIMELINE ──────────────────────────────────────── */}
            <div className="border-t pt-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1"><History size={12} /> Status Timeline</p>
                {timelineLoading && <Spinner size="sm" />}
              </div>
              {timeline.length > 0 ? (
                <div className="relative pl-4">
                  <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gray-200"></div>
                  {timeline.map((log, i) => {
                    const meta = STATUS_META[log.toStatus] || STATUS_META[log.toStatus?.replace('return_', '')?.replace('exchange_', '')] || { Icon: Clock, color: 'text-gray-500', label: log.toStatus };
                    const label = log.toStatus?.startsWith('return_') ? `Return: ${log.toStatus.replace('return_', '')}` : log.toStatus?.startsWith('exchange_') ? `Exchange: ${log.toStatus.replace('exchange_', '')}` : meta.label;
                    return (
                      <div key={log.id} className="relative flex items-start gap-3 mb-3 last:mb-0">
                        <div className={`w-3.5 h-3.5 rounded-full border-2 bg-white z-10 flex-shrink-0 mt-0.5 ${i === timeline.length - 1 ? 'border-emerald-500' : 'border-gray-300'}`}></div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold ${meta.color || 'text-gray-700'}`}>{label}</p>
                          {log.note && <p className="text-[10px] text-gray-500 mt-0.5">{log.note}</p>}
                          <p className="text-[10px] text-gray-400">{new Date(log.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : !timelineLoading && <p className="text-xs text-gray-400">No timeline data available</p>}
            </div>

            <div className="flex gap-2 pt-2">
              {!isClosed && <button className="btn-primary text-sm flex items-center gap-1.5" onClick={() => { setDetail(false); openEdit(selected); }}><Edit2 size={14} /> Update Status</button>}
              <button className="btn-secondary text-sm flex items-center gap-1.5" onClick={() => invoice(selected.id)}><FileText size={14} /> Invoice</button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── STATUS UPDATE DRAWER ─────────────────────────────────────────────── */}
      <Drawer open={editOpen} onClose={() => setEdit(false)} title={`Update — ${selected?.orderNumber}`}
        footer={<><button className="btn-secondary flex-1" onClick={() => setEdit(false)}>Cancel</button><button className="btn-primary flex-1" onClick={saveStatus} disabled={saving}>{saving ? 'Updating...' : 'Update & Notify'}</button></>}>
        {selected && (
          <>
            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
              {[['status','Status & Payment'],['return','Return'],['exchange','Exchange']].map(([key,lbl]) => (
                <button key={key} onClick={() => setTab(key)}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${activeTab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                  {lbl}
                </button>
              ))}
            </div>

            <Alert type="info">
              <MessageSquare size={12} className="inline mr-1" />
              Customer receives a WhatsApp notification automatically on every update.
            </Alert>

            {/* ── STATUS TAB ──────────────────────────────────────────────────── */}
            {activeTab === 'status' && (
              <>
                <Field label="Order Status">
                  {allowedNext.length === 0
                    ? <p className="text-sm text-gray-400 italic">No further transitions available for {selected.status} orders.</p>
                    : <div className="grid grid-cols-2 gap-2">
                        {allowedNext.map(s => {
                          const m = STATUS_META[s];
                          return (
                            <button key={s} onClick={() => setStatusForm(f => ({ ...f, status: s }))}
                              className={`flex items-start gap-2 p-3 rounded-xl border-2 text-sm transition-all ${statusForm.status === s ? 'border-emerald-400 bg-emerald-50' : 'border-gray-100 hover:border-gray-200'}`}>
                              <m.Icon size={16} className={`mt-0.5 ${m.color} flex-shrink-0`} />
                              <div className="text-left">
                                <p className="font-medium text-gray-800">{m.label}</p>
                                <p className="text-xs text-gray-400">{{
                                  confirmed:'Confirm to customer', processing:'Pack & prepare', shipped:'Enter tracking',
                                  delivered:'Mark complete + invoice sent', cancelled:'Restock items', returned:'Restock + refund',
                                }[s]}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                  }
                </Field>
                {statusForm.status === 'shipped' && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Tracking ID"><input className="input" value={statusForm.trackingId} onChange={e => setStatusForm(f => ({ ...f, trackingId: e.target.value }))} placeholder="e.g. DTDC12345" /></Field>
                    <Field label="Expected Date"><input className="input" type="date" value={statusForm.expectedDate} onChange={e => setStatusForm(f => ({ ...f, expectedDate: e.target.value }))} /></Field>
                  </div>
                )}
                {statusForm.status === 'cancelled' && (
                  <>
                    <Field label="Cancellation Reason" required>
                      <div className="space-y-1.5 mb-2">
                        {CANCEL_REASONS.map(r => (
                          <label key={r} className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer text-sm ${statusForm.cancelReason === r ? 'border-red-300 bg-red-50' : 'border-gray-100 hover:border-gray-200'}`}>
                            <input type="radio" name="cr" checked={statusForm.cancelReason === r} onChange={() => setStatusForm(f => ({ ...f, cancelReason: r }))} />
                            {r}
                          </label>
                        ))}
                      </div>
                    </Field>
                    <Alert type="error">Stock will be restocked and customer order count adjusted. {selected.paymentMethod !== 'cod' && 'Refund details will be included in the notification.'}</Alert>
                    <Field label="Stock Log Note (Optional)">
                      <input className="input" value={statusForm.notes} onChange={e => setStatusForm(f => ({ ...f, notes: e.target.value }))} placeholder="e.g. Return to warehouse" />
                    </Field>
                  </>
                )}
                <Field label="Payment Status">
                  <select className="input" value={statusForm.paymentStatus} onChange={e => setStatusForm(f => ({ ...f, paymentStatus: e.target.value }))}>
                    {PAY_OPTS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </Field>
              </>
            )}

            {/* ── RETURN TAB ──────────────────────────────────────────────────── */}
            {activeTab === 'return' && (
              <>
                {!isDelivered && selected.status !== 'returned' ? (
                  <Alert type="warning">Returns are only available for delivered orders.</Alert>
                ) : (
                  <>
                    <Field label="Return Reason">
                      <div className="space-y-1.5">
                        {RETURN_REASONS.map(r => (
                          <label key={r} className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer text-sm ${statusForm.returnReason === r ? 'border-orange-300 bg-orange-50' : 'border-gray-100 hover:border-gray-200'}`}>
                            <input type="radio" name="rr" checked={statusForm.returnReason === r} onChange={() => setStatusForm(f => ({ ...f, returnReason: r, status: 'returned' }))} />
                            {r}
                          </label>
                        ))}
                      </div>
                    </Field>
                    {(selected.returnStatus || statusForm.returnReason) && (
                      <Field label="Return Status">
                        <select className="input" value={statusForm.returnStatus} onChange={e => setStatusForm(f => ({ ...f, returnStatus: e.target.value }))}>
                          <option value="">Select status...</option>
                          {RETURN_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                        </select>
                      </Field>
                    )}
                    {selected.paymentMethod !== 'cod' && (
                      <Field label="Refund Amount (₹)">
                        <input className="input" type="number" value={statusForm.refundAmount} onChange={e => setStatusForm(f => ({ ...f, refundAmount: e.target.value }))} placeholder={`Max ₹${selected.total}`} />
                      </Field>
                    )}
                    <Alert type="warning">Items will be restocked once return is confirmed. Refund processed after pickup.</Alert>
                    <Field label="Stock Log Note (Optional)">
                      <input className="input" value={statusForm.notes} onChange={e => setStatusForm(f => ({ ...f, notes: e.target.value }))} placeholder="e.g. Items checked, good condition" />
                    </Field>
                  </>
                )}
              </>
            )}

            {/* ── EXCHANGE TAB ─────────────────────────────────────────────────── */}
            {activeTab === 'exchange' && (
              <>
                {!isDelivered && selected.exchangeStatus !== 'requested' ? (
                  <Alert type="warning">Exchanges are only available for delivered orders.</Alert>
                ) : (
                  <>
                    <Field label="Exchange Reason">
                      <div className="space-y-1.5">
                        {EXCHANGE_REASONS.map(r => (
                          <label key={r} className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer text-sm ${statusForm.exchangeReason === r ? 'border-blue-300 bg-blue-50' : 'border-gray-100 hover:border-gray-200'}`}>
                            <input type="radio" name="er" checked={statusForm.exchangeReason === r} onChange={() => setStatusForm(f => ({ ...f, exchangeReason: r }))} />
                            {r}
                          </label>
                        ))}
                      </div>
                    </Field>
                    <Field label="Exchange Status">
                      <select className="input" value={statusForm.exchangeStatus} onChange={e => setStatusForm(f => ({ ...f, exchangeStatus: e.target.value }))}>
                        <option value="">Select status...</option>
                        {EXCHANGE_STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                      </select>
                    </Field>
                    <Alert type="info">Exchange keeps the original order as delivered. Customer gets a replacement item dispatched.</Alert>
                  </>
                )}
              </>
            )}
          </>
        )}
      </Drawer>

      {/* ── CREATE ORDER DRAWER ──────────────────────────────────────────────── */}
      <Drawer open={createOpen} onClose={() => setCreate(false)} title="Create New Order"
        footer={<><button className="btn-secondary flex-1" onClick={() => setCreate(false)}>Cancel</button><button className="btn-primary flex-1" onClick={createOrder} disabled={saving}>{saving ? 'Creating...' : 'Create & Notify'}</button></>}>
        <Field label="Customer" required>
          <select className="input" value={orderForm.customerId} onChange={e => setOrderForm(f => ({ ...f, customerId: e.target.value }))}>
            <option value="">Select customer...</option>
            {customers.map(c => <option key={c.id} value={c.id}>{c.name || c.phone} {c.name ? `(${c.phone})` : ''}</option>)}
          </select>
        </Field>
        <div className="border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-gray-700">Items</p>
            <button className="btn-secondary text-xs" onClick={addItem}>+ Add Item</button>
          </div>
          {orderForm.items.map((item, i) => (
            <div key={i} className="bg-gray-50 rounded-xl p-3 mb-2 space-y-2">
              <div className="flex gap-2">
                <select className="input text-sm flex-1" value={item.productId} onChange={e => updateItem(i, 'productId', e.target.value)}>
                  <option value="">Select product...</option>
                  {products.filter(p => p.isActive && p.stock > 0).map(p => <option key={p.id} value={p.id}>{p.name} — ₹{p.price} (stock: {p.stock})</option>)}
                </select>
                <input className="input w-20 text-sm" type="number" min="1" value={item.quantity} onChange={e => updateItem(i, 'quantity', Number(e.target.value))} />
                {i > 0 && <button className="text-red-400 hover:text-red-600 px-1" onClick={() => removeItem(i)}><XCircle size={16} /></button>}
              </div>
              {item.productId && <p className="text-xs text-emerald-600">₹{((products.find(p => p.id === item.productId)?.price || 0) * item.quantity).toFixed(2)}</p>}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Discount (₹)"><input className="input" type="number" min="0" value={orderForm.discount} onChange={e => setOrderForm(f => ({ ...f, discount: e.target.value }))} /></Field>
          <Field label="Tax (₹)"><input className="input" type="number" min="0" value={orderForm.tax} onChange={e => setOrderForm(f => ({ ...f, tax: e.target.value }))} /></Field>
          <Field label="Delivery (₹)"><input className="input" type="number" min="0" value={orderForm.deliveryCharge} onChange={e => setOrderForm(f => ({ ...f, deliveryCharge: e.target.value }))} /></Field>
        </div>
        <div className="bg-emerald-50 rounded-xl p-3 text-sm font-semibold text-emerald-800">Total: ₹{calcTotal().toFixed(2)}</div>
        <Field label="Payment Method">
          <select className="input" value={orderForm.paymentMethod} onChange={e => setOrderForm(f => ({ ...f, paymentMethod: e.target.value }))}>
            <option value="cod">Cash on Delivery</option>
            <option value="online">Online Payment</option>
            <option value="whatsapp_pay">WhatsApp Pay</option>
          </select>
        </Field>
        <Field label="Delivery Name"><input className="input" value={orderForm.deliveryName} onChange={e => setOrderForm(f => ({ ...f, deliveryName: e.target.value }))} placeholder="Full name for delivery" /></Field>
        <Field label="Delivery Phone"><input className="input" value={orderForm.deliveryPhone} onChange={e => setOrderForm(f => ({ ...f, deliveryPhone: e.target.value }))} placeholder="10-digit phone" /></Field>
        <Field label="Delivery Address"><textarea className="input resize-none h-16" value={orderForm.deliveryAddress} onChange={e => setOrderForm(f => ({ ...f, deliveryAddress: e.target.value }))} placeholder="Full delivery address..." /></Field>
        <Alert type="info">Customer receives a WhatsApp order confirmation automatically.</Alert>
      </Drawer>
    </div>
  );
}
