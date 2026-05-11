import { useState, useCallback, useEffect } from 'react';
import ReactFlow, {
  MiniMap, Controls, Background, useNodesState, useEdgesState,
  addEdge, MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuthStore from '../../store/authStore';
import { Drawer, Field, Confirm, Spinner } from '../../components/ui';
import { 
  Zap, MessageSquare, List, GitBranch, Settings, Timer, 
  Circle, Plus, Sparkles, Save, ArrowLeft, Trash2, 
  UserPlus, Key, ShoppingCart, CheckCircle2, Calendar, 
  CreditCard, Moon, Bed, ChevronRight, Check, Lightbulb,
  LayoutTemplate, Star, Clock, Heart, RefreshCw,
  BookOpen, Tag, ClipboardList
} from 'lucide-react';

const nodeStyle = {
  trigger:       { bg: 'bg-emerald-50', border: 'border-emerald-300', Icon: Zap,          label: 'TRIGGER',     color: 'text-emerald-700' },
  message:       { bg: 'bg-blue-50',    border: 'border-blue-300',    Icon: MessageSquare, label: 'MESSAGE',    color: 'text-blue-700' },
  button_message:{ bg: 'bg-cyan-50',    border: 'border-cyan-300',    Icon: Circle,        label: 'BUTTONS',    color: 'text-cyan-700' },
  list_message:  { bg: 'bg-indigo-50',  border: 'border-indigo-300',  Icon: List,          label: 'LIST MENU',  color: 'text-indigo-700' },
  condition:     { bg: 'bg-amber-50',   border: 'border-amber-300',   Icon: GitBranch,     label: 'CONDITION',  color: 'text-amber-700' },
  action:        { bg: 'bg-purple-50',  border: 'border-purple-300',  Icon: Settings,      label: 'ACTION',     color: 'text-purple-700' },
  send_catalog:  { bg: 'bg-teal-50',    border: 'border-teal-300',    Icon: BookOpen,      label: 'CATALOG',    color: 'text-teal-700' },
  send_coupon:   { bg: 'bg-orange-50',  border: 'border-orange-300',  Icon: Tag,           label: 'COUPON',     color: 'text-orange-700' },
  request_review:{ bg: 'bg-amber-50',   border: 'border-amber-300',   Icon: Star,          label: 'REVIEW',     color: 'text-amber-700' },
  delay:         { bg: 'bg-gray-50',    border: 'border-gray-300',    Icon: Timer,         label: 'DELAY',      color: 'text-gray-700' },
  end:           { bg: 'bg-red-50',     border: 'border-red-200',     Icon: Circle,        label: 'END',        color: 'text-red-600' },
};

function FlowNode({ data, selected }) {
  const s = nodeStyle[data.type] || nodeStyle.message;
  return (
    <div className={`${s.bg} border-2 ${selected ? 'border-opacity-100 shadow-lg scale-105' : 'border-opacity-60'} ${s.border} rounded-xl min-w-[190px] max-w-[250px] shadow-sm transition-transform`}>
      <div className="px-3 py-2 border-b border-black/5 flex items-center gap-2">
        <s.Icon size={14} className={s.color} />
        <span className={`text-[10px] font-bold tracking-wider ${s.color}`}>{s.label}</span>
      </div>
      <div className="px-3 py-2.5">
        <p className="text-xs font-semibold text-gray-800 leading-tight">{data.label}</p>
        {data.content && <p className="text-xs text-gray-500 mt-1 leading-relaxed line-clamp-2">{data.content}</p>}
        {data.type === 'button_message' && data.buttons?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {data.buttons.slice(0, 3).map((b, i) => <span key={i} className="text-[10px] bg-cyan-100 text-cyan-700 px-2 py-0.5 rounded-full">{b.title}</span>)}
          </div>
        )}
        {data.type === 'list_message' && data.sections?.length > 0 && (
          <div className="mt-1.5 text-[10px] text-indigo-500">{data.sections.reduce((s, sec) => s + (sec.rows?.length || 0), 0)} options</div>
        )}
      </div>
    </div>
  );
}

const nodeTypes = { flowNode: FlowNode };

const TRIGGERS = [
  { value: 'new_customer',       label: 'New Customer',       Icon: UserPlus,    desc: 'First message from a new customer' },
  { value: 'keyword_match',      label: 'Keyword Match',      Icon: Key,         desc: 'When a keyword is triggered' },
  { value: 'order_placed',       label: 'Order Placed',       Icon: ShoppingCart, desc: 'When customer places an order' },
  { value: 'order_confirmed',    label: 'Order Confirmed',    Icon: CheckCircle2, desc: 'When order is confirmed by admin' },
  { value: 'order_shipped',      label: 'Order Shipped',      Icon: ShoppingCart, desc: 'When order is shipped' },
  { value: 'order_delivered',    label: 'Order Delivered',    Icon: CheckCircle2, desc: 'When order is marked delivered' },
  { value: 'payment_received',   label: 'Payment Received',   Icon: CreditCard,   desc: 'When payment is confirmed' },
  { value: 'review_requested',   label: 'Review Request',     Icon: Star,         desc: 'After delivery — ask for review' },
  { value: 'cart_abandoned',     label: 'Cart Abandoned',     Icon: ShoppingCart, desc: 'Customer added items but didn\'t order' },
  { value: 'bulk_enquiry',       label: 'Bulk Enquiry',       Icon: ClipboardList, desc: 'Customer submitted a bulk enquiry' },
  { value: 'low_stock_alert',    label: 'Low Stock Alert',    Icon: Moon,         desc: 'Product stock below threshold' },
  { value: 'inactivity_7days',   label: 'Inactive 7 Days',    Icon: Moon,         desc: 'Customer inactive for 7 days' },
  { value: 'inactivity_30days',  label: 'Inactive 30 Days',   Icon: Bed,          desc: 'Customer inactive for 30 days' },
];

const NODE_PALETTE = [
  { type: 'message',        Icon: MessageSquare, label: 'Send Message',      desc: 'Plain text message' },
  { type: 'button_message', Icon: Circle,        label: 'Button Message',    desc: 'Up to 3 reply buttons' },
  { type: 'list_message',   Icon: List,          label: 'List Menu',         desc: 'Tappable list (10 items)' },
  { type: 'condition',      Icon: GitBranch,     label: 'Condition',         desc: 'Branch by condition' },
  { type: 'action',         Icon: Settings,      label: 'Action',            desc: 'Tag / update customer / award points' },
  { type: 'send_catalog',   Icon: BookOpen,      label: 'Share Catalog',     desc: 'Send product catalog link' },
  { type: 'send_coupon',    Icon: Tag,           label: 'Send Coupon',       desc: 'Send a discount coupon code' },
  { type: 'request_review', Icon: Star,          label: 'Request Review',    desc: 'Ask customer to rate order' },
  { type: 'delay',          Icon: Timer,         label: 'Delay',             desc: 'Wait before next step' },
  { type: 'end',            Icon: Circle,        label: 'End Flow',          desc: 'Stop the flow' },
];

const AI_PROMPT_EXAMPLES = [
  "Welcome new customers with a greeting and 10% discount coupon",
  "Follow up after order delivery to collect a product review",
  "Re-engage customers inactive for 7 days with a flash sale",
  "Send order shipped confirmation with tracking details",
  "Thank customer after payment and suggest complementary products",
  "Send bulk enquiry acknowledgement and promise a quote within 24hrs",
  "Recover abandoned cart with reminder and limited-time offer",
  "Send post-purchase loyalty points earned notification",
];

const FLOW_TEMPLATES = [
  {
    id: 'welcome',
    name: 'Welcome New Customer',
    desc: 'Greet new customers, introduce your business, and offer a discount',
    Icon: UserPlus,
    color: 'from-emerald-400 to-teal-500',
    badge: 'Popular',
    trigger: 'new_customer',
    nodes: [
      { id: 't1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: 'New Customer', content: 'First message from a new customer' } },
      { id: 't2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message', label: 'Welcome Greeting', content: 'Hi {customer_name}! 🎉 Welcome to {business_name}!\n\nWe\'re thrilled to have you. Here\'s a special *10% discount* on your first order — use code *WELCOME10*.' } },
      { id: 't3', type: 'flowNode', position: { x: 250, y: 370 }, data: { type: 'button_message', label: 'Quick Actions', content: 'What would you like to do?', buttons: [{ id: 'browse', title: 'Browse Products' }, { id: 'offers', title: 'See Offers' }, { id: 'help', title: 'Talk to Support' }], header: '', footer: 'Reply anytime to see this menu' } },
      { id: 't4', type: 'flowNode', position: { x: 250, y: 560 }, data: { type: 'end', label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'te1', source: 't1', target: 't2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
      { id: 'te2', source: 't2', target: 't3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#06b6d4', strokeWidth: 1.5 } },
      { id: 'te3', source: 't3', target: 't4', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  },
  {
    id: 'order_confirm',
    name: 'Order Confirmation',
    desc: 'Confirm order, share details, and set delivery expectations',
    Icon: ShoppingCart,
    color: 'from-blue-400 to-indigo-500',
    badge: 'Essential',
    trigger: 'order_placed',
    nodes: [
      { id: 't1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: 'Order Placed', content: 'When customer places an order' } },
      { id: 't2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message', label: 'Order Confirmed', content: 'Thank you, {customer_name}! Your order has been confirmed.\n\nOrder Total: *₹{order_total}*\nEstimated Delivery: 2-3 business days\n\nWe\'ll keep you updated!' } },
      { id: 't3', type: 'flowNode', position: { x: 250, y: 380 }, data: { type: 'condition', label: 'Check Order Value', content: 'If order total > 1000' } },
      { id: 't4', type: 'flowNode', position: { x: 80, y: 540 },  data: { type: 'message', label: 'VIP Thank You', content: 'As a valued customer, you\'ve earned *free express delivery* on this order! 🚀' } },
      { id: 't5', type: 'flowNode', position: { x: 420, y: 540 }, data: { type: 'action', label: 'Tag as VIP', content: 'Tag customer as: high_value' } },
      { id: 't6', type: 'flowNode', position: { x: 250, y: 700 }, data: { type: 'end', label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'te1', source: 't1', target: 't2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
      { id: 'te2', source: 't2', target: 't3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#f59e0b', strokeWidth: 1.5 } },
      { id: 'te3', source: 't3', target: 't4', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#3b82f6', strokeWidth: 1.5 }, label: 'Yes' },
      { id: 'te4', source: 't3', target: 't5', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#8b5cf6', strokeWidth: 1.5 }, label: 'No' },
      { id: 'te5', source: 't4', target: 't6', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
      { id: 'te6', source: 't5', target: 't6', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  },
  {
    id: 'feedback',
    name: 'Post-Delivery Feedback',
    desc: 'Collect customer feedback after order delivery with rating buttons',
    Icon: Star,
    color: 'from-amber-400 to-orange-500',
    trigger: 'order_delivered',
    nodes: [
      { id: 't1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: 'Order Delivered', content: 'When order is marked delivered' } },
      { id: 't2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'delay', label: 'Wait 2 Hours', content: 'Wait 2 hours' } },
      { id: 't3', type: 'flowNode', position: { x: 250, y: 350 }, data: { type: 'button_message', label: 'Ask for Rating', content: 'Hi {customer_name}, your order has been delivered! How was your experience?', buttons: [{ id: 'great', title: 'Great!' }, { id: 'okay', title: 'It was okay' }, { id: 'bad', title: 'Not satisfied' }], header: 'Rate Your Experience', footer: '' } },
      { id: 't4', type: 'flowNode', position: { x: 250, y: 540 }, data: { type: 'message', label: 'Thank You', content: 'Thank you for your feedback! We appreciate it and are always working to improve. 🙏' } },
      { id: 't5', type: 'flowNode', position: { x: 250, y: 690 }, data: { type: 'end', label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'te1', source: 't1', target: 't2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
      { id: 'te2', source: 't2', target: 't3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#06b6d4', strokeWidth: 1.5 } },
      { id: 'te3', source: 't3', target: 't4', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#3b82f6', strokeWidth: 1.5 } },
      { id: 'te4', source: 't4', target: 't5', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  },
  {
    id: 'winback',
    name: 'Win-Back Inactive Customer',
    desc: 'Re-engage customers who haven\'t interacted in 7 days',
    Icon: RefreshCw,
    color: 'from-purple-400 to-violet-500',
    trigger: 'inactivity_7days',
    nodes: [
      { id: 't1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: 'Inactive 7 Days', content: 'Customer inactive for 7 days' } },
      { id: 't2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message', label: 'We Miss You', content: 'Hi {customer_name}, we noticed you haven\'t visited in a while!\n\nWe have some exciting new products you might love. Here\'s an exclusive *15% off* just for you — use code *COMEBACK15*' } },
      { id: 't3', type: 'flowNode', position: { x: 250, y: 400 }, data: { type: 'button_message', label: 'Re-engage Options', content: 'Ready to explore?', buttons: [{ id: 'shop', title: 'Shop Now' }, { id: 'later', title: 'Remind Me Later' }], header: '', footer: '' } },
      { id: 't4', type: 'flowNode', position: { x: 250, y: 580 }, data: { type: 'action', label: 'Tag Re-engaged', content: 'Tag customer as: re-engaged' } },
      { id: 't5', type: 'flowNode', position: { x: 250, y: 720 }, data: { type: 'end', label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'te1', source: 't1', target: 't2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
      { id: 'te2', source: 't2', target: 't3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#06b6d4', strokeWidth: 1.5 } },
      { id: 'te3', source: 't3', target: 't4', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#8b5cf6', strokeWidth: 1.5 } },
      { id: 'te4', source: 't4', target: 't5', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  },
  {
    id: 'appointment',
    name: 'Appointment Reminder',
    desc: 'Send reminders and confirm attendance before appointments',
    Icon: Calendar,
    color: 'from-cyan-400 to-blue-500',
    trigger: 'appointment_booked',
    nodes: [
      { id: 't1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: 'Appointment Booked', content: 'When appointment is scheduled' } },
      { id: 't2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message', label: 'Booking Confirmed', content: 'Hi {customer_name}, your appointment has been booked!\n\nWe look forward to seeing you. You\'ll receive a reminder before your appointment.' } },
      { id: 't3', type: 'flowNode', position: { x: 250, y: 370 }, data: { type: 'delay', label: 'Wait Until Day Before', content: 'Wait 1 day' } },
      { id: 't4', type: 'flowNode', position: { x: 250, y: 520 }, data: { type: 'button_message', label: 'Confirm Attendance', content: 'Hi {customer_name}, just a reminder — your appointment is tomorrow! Can you confirm you\'ll be there?', buttons: [{ id: 'yes', title: 'Yes, I\'ll be there' }, { id: 'reschedule', title: 'Reschedule' }, { id: 'cancel', title: 'Cancel' }], header: 'Appointment Reminder', footer: '' } },
      { id: 't5', type: 'flowNode', position: { x: 250, y: 720 }, data: { type: 'end', label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'te1', source: 't1', target: 't2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
      { id: 'te2', source: 't2', target: 't3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
      { id: 'te3', source: 't3', target: 't4', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#06b6d4', strokeWidth: 1.5 } },
      { id: 'te4', source: 't4', target: 't5', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  },
  {
    id: 'payment_thanks',
    name: 'Payment Thank You & Upsell',
    desc: 'Thank customers after payment and suggest related products',
    Icon: CreditCard,
    color: 'from-pink-400 to-rose-500',
    trigger: 'payment_received',
    nodes: [
      { id: 't1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: 'Payment Received', content: 'When payment is confirmed' } },
      { id: 't2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message', label: 'Payment Confirmed', content: 'Payment received! Thank you, {customer_name}.\n\nYour order of *₹{order_total}* is now being processed. You\'ll receive updates as it ships.' } },
      { id: 't3', type: 'flowNode', position: { x: 250, y: 370 }, data: { type: 'delay', label: 'Wait 30 Minutes', content: 'Wait 30 minutes' } },
      { id: 't4', type: 'flowNode', position: { x: 250, y: 520 }, data: { type: 'list_message', label: 'Suggest Related Items', content: 'Customers who bought similar items also loved these:', buttonLabel: 'View Suggestions', sections: [{ title: 'Recommended For You', rows: [{ id: 'item1', title: 'Premium Bundle', description: 'Save 20% with our bundle offer' }, { id: 'item2', title: 'Accessories Pack', description: 'Complete your purchase' }, { id: 'item3', title: 'Extended Warranty', description: '1-year protection plan' }] }], header: 'You Might Also Like', footer: '' } },
      { id: 't5', type: 'flowNode', position: { x: 250, y: 720 }, data: { type: 'end', label: 'End Flow', content: 'Flow completed' } },
    ],
    edges: [
      { id: 'te1', source: 't1', target: 't2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
      { id: 'te2', source: 't2', target: 't3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
      { id: 'te3', source: 't3', target: 't4', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6366f1', strokeWidth: 1.5 } },
      { id: 'te4', source: 't4', target: 't5', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
    ],
  },
];

let nodeId = 100;
const newId = () => `n${++nodeId}`;

const DEFAULT_NODES = (trigger) => [
  { id: 'n1', type: 'flowNode', position: { x: 250, y: 50 },  data: { type: 'trigger', label: TRIGGERS.find(t => t.value === trigger)?.label || 'Trigger', content: TRIGGERS.find(t => t.value === trigger)?.desc || '' } },
  { id: 'n2', type: 'flowNode', position: { x: 250, y: 200 }, data: { type: 'message', label: 'Welcome Message', content: 'Hi {customer_name}! Welcome to our service.\n\nType *menu* to see our options.' } },
  { id: 'n3', type: 'flowNode', position: { x: 250, y: 350 }, data: { type: 'end',     label: 'End Flow',       content: 'Flow completed' } },
];
const DEFAULT_EDGES = [
  { id: 'e1-2', source: 'n1', target: 'n2', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 2 } },
  { id: 'e2-3', source: 'n2', target: 'n3', markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#6b7280', strokeWidth: 1.5 } },
];

export default function FlowBuilder() {
  const { hasFeature } = useAuthStore();
  const [flows, setFlows] = useState([]);
  const [selectedFlow, setSelectedFlow] = useState(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [listOpen, setListOpen] = useState(true);
  const [newFlowDrawer, setNewFlowDrawer] = useState(false);
  const [aiDrawer, setAiDrawer] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [nodeDrawer, setNodeDrawer] = useState(false);
  const [editingNode, setEditingNode] = useState(null);
  const [nodeForm, setNodeForm] = useState({ label: '', content: '', type: 'message', buttons: [], sections: [], header: '', footer: '', buttonLabel: '' });
  const [flowForm, setFlowForm] = useState({ name: '', trigger: 'new_customer' });
  const [confirm, setConfirm] = useState(null);

  const isLocked = !hasFeature('flows');

  const loadFlows = useCallback(async () => {
    try { const { data } = await api.get('/flows'); setFlows(data); }
    catch { toast.error('Failed to load flows'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadFlows(); }, [loadFlows]);

  const openFlow = (flow) => {
    setSelectedFlow(flow);
    setListOpen(false);
    setNodes(flow.nodes?.length ? flow.nodes : DEFAULT_NODES(flow.trigger));
    setEdges(flow.edges?.length ? flow.edges : DEFAULT_EDGES);
  };

  const createFlow = async () => {
    if (!flowForm.name) return toast.error('Flow name required');
    try {
      const { data } = await api.post('/flows', { ...flowForm, nodes: DEFAULT_NODES(flowForm.trigger), edges: DEFAULT_EDGES });
      toast.success('Flow created!');
      setNewFlowDrawer(false);
      await loadFlows();
      openFlow(data);
    } catch (e) { toast.error(e.error || 'Failed'); }
  };

  const useTemplate = async (template) => {
    try {
      const { data } = await api.post('/flows', { name: template.name, trigger: template.trigger, nodes: template.nodes, edges: template.edges });
      toast.success(`"${template.name}" template created!`);
      setNewFlowDrawer(false);
      await loadFlows();
      openFlow(data);
    } catch (e) { toast.error(e.error || 'Failed to create from template'); }
  };

  const saveFlow = async () => {
    if (!selectedFlow) return;
    setSaving(true);
    try {
      await api.put(`/flows/${selectedFlow.id}`, { nodes, edges });
      toast.success('Flow saved ✓');
      await loadFlows();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const deleteFlow = async (id) => {
    try {
      await api.delete(`/flows/${id}`);
      toast.success('Flow deleted');
      setConfirm(null);
      if (selectedFlow?.id === id) { setSelectedFlow(null); setListOpen(true); }
      await loadFlows();
    } catch { toast.error('Failed'); }
  };

  const toggleFlowActive = async (flow, e) => {
    e.stopPropagation();
    try { await api.put(`/flows/${flow.id}`, { isActive: !flow.isActive }); await loadFlows(); }
    catch { toast.error('Failed'); }
  };

  const onConnect = useCallback((params) => {
    setEdges(es => addEdge({ ...params, markerEnd: { type: MarkerType.ArrowClosed }, style: { stroke: '#10b981', strokeWidth: 1.5 } }, es));
  }, [setEdges]);

  const addNode = (type) => {
    const defaults = {
      message:        { label: 'Send Message',    content: 'Your message here...' },
      button_message: { label: 'Button Message',  content: 'Choose an option:', buttons: [{ id: 'btn_yes', title: 'Yes' }, { id: 'btn_no', title: 'No' }], header: '', footer: '' },
      list_message:   { label: 'List Menu',       content: 'Please select:', buttonLabel: 'View Options', sections: [{ title: 'Options', rows: [{ id: 'opt_1', title: 'Option 1', description: '' }] }], header: '', footer: '' },
      condition:      { label: 'Check Condition', content: 'If order total > 500' },
      action:         { label: 'Perform Action',  content: 'Tag customer as: vip' },
      delay:          { label: 'Wait',            content: 'Wait 1 hour' },
      end:            { label: 'End Flow',        content: 'Flow completed' },
    };
    const d = defaults[type] || { label: 'New Node', content: '' };
    setNodes(ns => [...ns, { id: newId(), type: 'flowNode', position: { x: 250 + Math.random() * 60 - 30, y: 200 + ns.length * 130 }, data: { type, ...d } }]);
  };

  const onNodeDoubleClick = useCallback((_, node) => {
    setEditingNode(node);
    setNodeForm({ label: node.data.label || '', content: node.data.content || '', type: node.data.type, buttons: node.data.buttons || [{ id: 'btn_1', title: 'Option 1' }, { id: 'btn_2', title: 'Option 2' }], sections: node.data.sections || [{ title: 'Options', rows: [{ id: 'opt_1', title: 'Option 1', description: '' }] }], header: node.data.header || '', footer: node.data.footer || '', buttonLabel: node.data.buttonLabel || 'View Options' });
    setNodeDrawer(true);
  }, []);

  const saveNodeEdit = () => {
    setNodes(ns => ns.map(n => n.id === editingNode.id ? { ...n, data: { ...n.data, ...nodeForm } } : n));
    setNodeDrawer(false); setEditingNode(null);
  };
  const deleteNode = () => {
    setNodes(ns => ns.filter(n => n.id !== editingNode.id));
    setEdges(es => es.filter(e => e.source !== editingNode.id && e.target !== editingNode.id));
    setNodeDrawer(false); setEditingNode(null);
  };

  const addButton = () => { if (nodeForm.buttons.length >= 3) return toast.error('Max 3 buttons'); setNodeForm(f => ({ ...f, buttons: [...f.buttons, { id: `btn_${Date.now()}`, title: `Option ${f.buttons.length + 1}` }] })); };
  const updateButton = (i, k, v) => setNodeForm(f => ({ ...f, buttons: f.buttons.map((b, idx) => idx === i ? { ...b, [k]: v } : b) }));
  const removeButton = (i) => setNodeForm(f => ({ ...f, buttons: f.buttons.filter((_, idx) => idx !== i) }));
  const addRow = (si) => { const s = JSON.parse(JSON.stringify(nodeForm.sections)); if ((s[si].rows?.length || 0) >= 10) return toast.error('Max 10 rows'); s[si].rows = [...(s[si].rows || []), { id: `opt_${Date.now()}`, title: 'New Option', description: '' }]; setNodeForm(f => ({ ...f, sections: s })); };
  const updateRow = (si, ri, k, v) => { const s = JSON.parse(JSON.stringify(nodeForm.sections)); s[si].rows[ri][k] = v; setNodeForm(f => ({ ...f, sections: s })); };
  const removeRow = (si, ri) => { const s = JSON.parse(JSON.stringify(nodeForm.sections)); s[si].rows.splice(ri, 1); setNodeForm(f => ({ ...f, sections: s })); };

  // ── AI Flow Generation ──────────────────────────────────────────────────────
  const generateWithAI = async () => {
    if (!aiPrompt.trim()) return toast.error('Describe the flow you want to create');
    setAiGenerating(true);
    setAiPreview(null);
    try {
      const { data } = await api.post('/flows/generate/ai', { prompt: aiPrompt });
      setAiPreview(data);
      toast.success('Flow generated! Review and save.');
    } catch (e) {
      toast.error(e.error || 'AI generation failed. Try a more specific prompt.');
    } finally { setAiGenerating(false); }
  };

  const saveAiFlow = async () => {
    if (!aiPreview) return;
    try {
      const { data } = await api.post('/flows', aiPreview);
      toast.success('AI Flow saved!');
      setAiDrawer(false); setAiPreview(null); setAiPrompt('');
      await loadFlows();
      openFlow(data);
    } catch (e) { toast.error(e.error || 'Failed to save'); }
  };

  if (isLocked) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div><h1 className="page-title">Flow Builder</h1><p className="text-sm text-gray-400">Automate WhatsApp conversations visually</p></div>
        </div>
        <div className="card text-center py-16">
          <div className="flex justify-center mb-4"><Zap size={48} className="text-emerald-500" /></div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Flow Builder</h2>
          <p className="text-gray-400 mb-6 max-w-md mx-auto">Build powerful visual automation flows. Available on Growth and Pro plans.</p>
          <div className="grid grid-cols-2 gap-3 max-w-lg mx-auto mb-8 text-left">
            {['Visual drag-and-drop builder','AI generates flows from prompt','Button & list interactive nodes','Trigger on any business event','Branch flows with conditions','Delay + action nodes'].map(f => (
              <div key={f} className="flex items-center gap-2 text-sm text-gray-600"><span className="text-emerald-500"><Check size={14} /></span>{f}</div>
            ))}
          </div>
          <a href="/settings?tab=billing" className="btn-primary flex items-center gap-2 px-6 mx-auto"><Rocket size={16} /> Upgrade to Growth — ₹2,499/mo</a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Flow List Panel */}
      {listOpen && (
        <div className="w-72 h-full bg-white border-r border-gray-100 flex flex-col flex-shrink-0">
          <div className="px-4 py-4 border-b border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <div><h1 className="font-semibold text-gray-900">Flow Builder</h1><p className="text-xs text-gray-400">{flows.length} flows</p></div>
              <button className="btn-primary text-xs px-3 py-2 flex items-center gap-1" onClick={() => setNewFlowDrawer(true)}><Plus size={14} /> New</button>
            </div>
            {/* AI Generate Button */}
            <button onClick={() => setAiDrawer(true)} className="w-full flex items-center gap-2 px-3 py-2.5 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl text-sm font-medium text-purple-700 hover:from-purple-100 hover:to-indigo-100 transition-colors">
              <Sparkles size={16} className="text-purple-500" />
              <span>Generate with AI</span>
              <span className="ml-auto text-xs text-purple-400">Describe → Build</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {loading ? <div className="flex justify-center py-8"><div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"/></div>
            : flows.length === 0 ? (
              <div className="py-6 px-1">
                <div className="text-center mb-4">
                  <div className="flex justify-center mb-2"><Zap size={28} className="text-gray-200" /></div>
                  <p className="text-sm font-medium text-gray-600 mb-0.5">No flows yet</p>
                  <p className="text-xs text-gray-400">Start from a template or create your own</p>
                </div>
                <button className="btn-primary text-xs px-3 py-2 w-full mb-2 flex items-center justify-center gap-2" onClick={() => setNewFlowDrawer(true)}><Plus size={14} /> Create Manually</button>
                <button className="btn-secondary text-xs px-3 py-2 w-full mb-3 flex items-center justify-center gap-2" onClick={() => setAiDrawer(true)}><Sparkles size={14} /> Generate with AI</button>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Quick Start Templates</p>
                <div className="space-y-1.5">
                  {FLOW_TEMPLATES.slice(0, 4).map(t => (
                    <button key={t.id} onClick={() => useTemplate(t)} className="w-full text-left flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-100 hover:border-emerald-200 hover:bg-emerald-50/50 transition-all group">
                      <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${t.color} flex items-center justify-center flex-shrink-0`}>
                        <t.Icon size={14} className="text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-800 truncate">{t.name}</p>
                        <p className="text-[10px] text-gray-400 truncate">{t.nodes.length} nodes · {t.trigger.replace(/_/g, ' ')}</p>
                      </div>
                      <ChevronRight size={12} className="text-gray-300 group-hover:text-emerald-500 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : flows.map(flow => (
              <div key={flow.id} onClick={() => openFlow(flow)}
                className={`p-3 rounded-xl border cursor-pointer transition-all hover:shadow-sm ${selectedFlow?.id === flow.id ? 'border-emerald-300 bg-emerald-50' : 'border-gray-100 hover:border-gray-200 bg-white'}`}>
                <div className="flex items-start justify-between mb-1">
                  <p className="text-sm font-medium text-gray-900 leading-tight flex-1 pr-2">{flow.name}</p>
                  <button onClick={(e) => toggleFlowActive(flow, e)} className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 transition-colors ${flow.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                    {flow.isActive ? 'ON' : 'OFF'}
                  </button>
                </div>
                <p className="text-xs text-gray-400">{TRIGGERS.find(t => t.value === flow.trigger)?.label || flow.trigger}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-gray-300">{flow.nodes?.length || 0} nodes</span>
                  <button onClick={e => { e.stopPropagation(); setConfirm({ id: flow.id, name: flow.name }); }} className="text-xs text-red-400 hover:text-red-600">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Canvas */}
      <div className="flex-1 relative bg-slate-50">
        {!selectedFlow ? (
          <div className="flex items-center justify-center h-full flex-col gap-4 text-center p-8">
            <Zap size={48} className="text-gray-200" />
            <p className="font-medium text-gray-600">Select a flow or create new</p>
            <div className="flex gap-3">
              <button className="btn-primary flex items-center gap-2" onClick={() => setNewFlowDrawer(true)}><Plus size={16} /> Create Flow</button>
              <button className="btn-secondary flex items-center gap-2" onClick={() => setAiDrawer(true)}><Sparkles size={16} /> Generate with AI</button>
            </div>
          </div>
        ) : (
          <>
            <div className="absolute top-3 left-3 right-3 z-10 flex items-center gap-2">
              {!listOpen && <button className="btn-secondary text-xs px-3 py-2 flex items-center gap-1.5" onClick={() => setListOpen(true)}><ArrowLeft size={14} /> Flows</button>}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-3 py-2 flex items-center gap-3 flex-1 min-w-0">
                <span className="text-sm font-semibold text-gray-800 truncate">{selectedFlow.name}</span>
                <div className="flex items-center gap-1 text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full flex-shrink-0">
                  {(() => {
                    const trig = TRIGGERS.find(t => t.value === selectedFlow.trigger);
                    return trig ? <><trig.Icon size={10} /> {trig.label}</> : selectedFlow.trigger;
                  })()}
                </div>
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${selectedFlow.isActive ? 'bg-emerald-500' : 'bg-gray-300'}`}/>
              </div>
              <button onClick={saveFlow} disabled={saving} className="btn-primary text-xs px-4 py-2 flex-shrink-0 flex items-center gap-2">{saving ? <Spinner size="sm" /> : <><Save size={14} /> Save</>}</button>
            </div>

            {/* Node Palette */}
            <div className="absolute top-16 left-3 z-10 bg-white rounded-xl border border-gray-200 shadow-sm p-2 space-y-1 max-h-[calc(100vh-200px)] overflow-y-auto">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-2 pb-1">Add Node</p>
              {NODE_PALETTE.map(n => (
                <button key={n.type} onClick={() => addNode(n.type)} className="flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-gray-50 text-left w-full transition-colors group">
                  <n.Icon size={16} className="text-gray-400 group-hover:text-emerald-500" />
                  <div>
                    <span className="text-xs font-medium text-gray-700 block">{n.label}</span>
                    <span className="text-[10px] text-gray-400">{n.desc}</span>
                  </div>
                </button>
              ))}
              <div className="border-t border-gray-100 pt-1 mt-1 px-2">
                <p className="text-[9px] text-gray-400">Double-click node to edit</p>
              </div>
            </div>

            <ReactFlow
              nodes={nodes} edges={edges}
              onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
              onConnect={onConnect} onNodeDoubleClick={onNodeDoubleClick}
              nodeTypes={nodeTypes} fitView deleteKeyCode="Delete" className="bg-slate-50"
            >
              <Background color="#e2e8f0" gap={20} />
              <Controls />
              <MiniMap nodeColor={(n) => ({ trigger:'#10b981', message:'#3b82f6', button_message:'#06b6d4', list_message:'#6366f1', condition:'#f59e0b', action:'#8b5cf6', delay:'#6b7280', end:'#ef4444' }[n.data?.type] || '#6b7280')} className="bg-white rounded-xl border border-gray-200" />
            </ReactFlow>
          </>
        )}
      </div>

      {/* ── AI Generate Drawer ───────────────────────────────────────────────── */}
      <Drawer open={aiDrawer} onClose={() => { setAiDrawer(false); setAiPreview(null); setAiPrompt(''); }} title="✨ Generate Flow with AI"
        footer={
          aiPreview
            ? <><button className="btn-secondary flex-1" onClick={() => setAiPreview(null)}>← Edit Prompt</button><button className="btn-primary flex-1 flex items-center justify-center gap-2" onClick={saveAiFlow}><Save size={16} /> Save This Flow</button></>
            : <><button className="btn-secondary flex-1" onClick={() => setAiDrawer(false)}>Cancel</button><button className="btn-primary flex-1 flex items-center justify-center gap-2" onClick={generateWithAI} disabled={aiGenerating}>{aiGenerating ? <><Spinner size="sm" /> Generating...</> : <><Sparkles size={16} /> Generate Flow</>}</button></>
        }>

        {!aiPreview ? (
          <>
            <div className="bg-purple-50 border border-purple-100 rounded-xl p-3 text-sm text-purple-700">
              <p className="font-semibold mb-1">How it works:</p>
              <p className="text-xs leading-relaxed">Describe what you want the automation to do in plain English. AI will generate a complete flow with the right nodes, messages, and connections — ready to use or customize.</p>
            </div>
            <Field label="Describe your flow" required>
              <textarea
                className="input resize-none h-28"
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                placeholder="e.g. Welcome new customers, show them a special 10% offer, wait 1 hour, then follow up if they haven't ordered yet..."
              />
            </Field>
            <div>
              <p className="text-xs font-medium text-gray-500 mb-2 flex items-center gap-1.5"><Lightbulb size={14} /> Try these examples:</p>
              <div className="space-y-2">
                {AI_PROMPT_EXAMPLES.map((ex, i) => (
                  <button key={i} onClick={() => setAiPrompt(ex)}
                    className="w-full text-left text-xs px-3 py-2 bg-gray-50 hover:bg-gray-100 rounded-lg text-gray-600 transition-colors border border-gray-100">
                    {ex}
                  </button>
                ))}
              </div>
            </div>
            {aiGenerating && (
              <div className="flex items-center gap-3 bg-purple-50 rounded-xl p-4">
                <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin flex-shrink-0"/>
                <div>
                  <p className="text-sm font-medium text-purple-700">AI is designing your flow...</p>
                  <p className="text-xs text-purple-500">Analysing prompt, choosing nodes, writing messages</p>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              <p className="text-sm font-semibold text-emerald-800 mb-1">✅ Flow Generated!</p>
              <p className="text-xs text-emerald-600">Review the flow below. You can save it as-is or save and then edit individual nodes in the builder.</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
              <div>
                <p className="text-xs text-gray-400">Flow Name</p>
                <p className="font-semibold text-gray-900">{aiPreview.name}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Trigger</p>
                <p className="text-sm font-medium">{TRIGGERS.find(t => t.value === aiPreview.trigger)?.label || aiPreview.trigger}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-2">Nodes ({aiPreview.nodes?.length})</p>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {aiPreview.nodes?.map((n, i) => {
                    const s = nodeStyle[n.data?.type] || nodeStyle.message;
                    return (
                      <div key={i} className={`flex items-start gap-2 p-2 rounded-lg ${s.bg}`}>
                        <span className="text-sm mt-0.5">{s.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold ${s.color}`}>{s.label}</p>
                          <p className="text-xs font-medium text-gray-800">{n.data?.label}</p>
                          {n.data?.content && <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.data.content}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </Drawer>

      {/* ── New Flow Drawer ──────────────────────────────────────────────────── */}
      <Drawer open={newFlowDrawer} onClose={() => setNewFlowDrawer(false)} title="Create New Flow"
        footer={<><button className="btn-secondary flex-1" onClick={() => setNewFlowDrawer(false)}>Cancel</button><button className="btn-primary flex-1" onClick={createFlow}>Create Flow</button></>}>

        {/* ── Templates Section ──────────────────────────────────── */}
        <div className="mb-5">
          <div className="flex items-center gap-2 mb-3">
            <LayoutTemplate size={16} className="text-purple-500" />
            <p className="text-sm font-semibold text-gray-800">Start from Template</p>
            <span className="text-[10px] bg-purple-100 text-purple-600 font-bold px-2 py-0.5 rounded-full">Recommended</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {FLOW_TEMPLATES.map(t => (
              <button key={t.id} onClick={() => useTemplate(t)}
                className="text-left flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-emerald-300 hover:shadow-sm transition-all group">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.color} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                  <t.Icon size={18} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                    {t.name}
                    {t.badge && <span className="text-[9px] bg-amber-100 text-amber-700 font-bold px-1.5 py-0.5 rounded-full">{t.badge}</span>}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">{t.desc}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-[10px] text-gray-300">{t.nodes.length} nodes</span>
                    <span className="text-[10px] text-gray-300">·</span>
                    <span className="text-[10px] text-gray-300">{TRIGGERS.find(tr => tr.value === t.trigger)?.label}</span>
                  </div>
                </div>
                <ChevronRight size={16} className="text-gray-300 group-hover:text-emerald-500 transition-colors flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>

        <div className="relative mb-5">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div>
          <div className="relative flex justify-center"><span className="bg-white px-3 text-xs text-gray-400 font-medium">or create from scratch</span></div>
        </div>

        <Field label="Flow Name" required>
          <input className="input" value={flowForm.name} onChange={e => setFlowForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. New Customer Welcome" />
        </Field>
        <Field label="Trigger Event" required>
          <div className="grid gap-2 mt-1">
            {TRIGGERS.map(t => (
              <label key={t.value} className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${flowForm.trigger === t.value ? 'border-emerald-400 bg-emerald-50' : 'border-gray-100 hover:border-gray-200'}`}>
                <input type="radio" name="trigger" value={t.value} checked={flowForm.trigger === t.value} onChange={e => setFlowForm(f => ({ ...f, trigger: e.target.value }))} className="mt-0.5" />
                <div><p className="text-sm font-medium text-gray-800">{t.label}</p><p className="text-xs text-gray-400">{t.desc}</p></div>
              </label>
            ))}
          </div>
        </Field>
      </Drawer>

      {/* ── Node Edit Drawer ─────────────────────────────────────────────────── */}
      <Drawer open={nodeDrawer} onClose={() => setNodeDrawer(false)} title="Edit Node"
        footer={<div className="flex gap-2 w-full"><button className="btn-danger text-xs px-3 flex items-center gap-1.5" onClick={deleteNode}><Trash2 size={14} /> Delete</button><button className="btn-secondary flex-1" onClick={() => setNodeDrawer(false)}>Cancel</button><button className="btn-primary flex-1" onClick={saveNodeEdit}>Update</button></div>}>
        {editingNode && (
          <>
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-4 ${nodeStyle[editingNode.data.type]?.bg} ${nodeStyle[editingNode.data.type]?.color}`}>
              {(() => {
                const Icon = nodeStyle[editingNode.data.type]?.Icon || Circle;
                return <Icon size={14} />;
              })()}
              {nodeStyle[editingNode.data.type]?.label}
            </div>
            <Field label="Node Label" required>
              <input className="input" value={nodeForm.label} onChange={e => setNodeForm(f => ({ ...f, label: e.target.value }))} placeholder="Node title..." />
            </Field>
            {editingNode.data.type === 'message' && (
              <>
                <Field label="Message Content">
                  <textarea className="input resize-none h-32" value={nodeForm.content} onChange={e => setNodeForm(f => ({ ...f, content: e.target.value }))} placeholder={'Message text...\nUse *bold*, _italic_\nVariables: {customer_name}, {business_name}, {order_total}'} />
                </Field>
                <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-700"><p className="font-semibold mb-1">Variables:</p><p>{'{customer_name}'} · {'{business_name}'} · {'{order_total}'}</p></div>
              </>
            )}
            {editingNode.data.type === 'button_message' && (
              <>
                <Field label="Header (optional)"><input className="input" value={nodeForm.header} onChange={e => setNodeForm(f => ({ ...f, header: e.target.value }))} placeholder="Short header" /></Field>
                <Field label="Body Message"><textarea className="input resize-none h-20" value={nodeForm.content} onChange={e => setNodeForm(f => ({ ...f, content: e.target.value }))} placeholder="Ask customer to choose..." /></Field>
                <Field label="Footer (optional)"><input className="input" value={nodeForm.footer} onChange={e => setNodeForm(f => ({ ...f, footer: e.target.value }))} placeholder="e.g. Reply anytime to go back" /></Field>
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-2"><p className="text-sm font-medium text-gray-700">Buttons <span className="text-xs text-gray-400">(max 3)</span></p>{nodeForm.buttons.length < 3 && <button className="text-xs text-emerald-600 font-medium" onClick={addButton}>+ Add</button>}</div>
                  {nodeForm.buttons.map((btn, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg mb-2">
                      <div className="flex-1 space-y-1">
                        <input className="input text-xs py-1" value={btn.title} onChange={e => updateButton(i, 'title', e.target.value)} placeholder="Button label (max 20 chars)" maxLength={20} />
                        <input className="input text-xs py-1 font-mono" value={btn.id} onChange={e => updateButton(i, 'id', e.target.value)} placeholder="btn_id (unique)" />
                      </div>
                      <button className="text-red-400 hover:text-red-600 px-1" onClick={() => removeButton(i)}>✕</button>
                    </div>
                  ))}
                </div>
              </>
            )}
            {editingNode.data.type === 'list_message' && (
              <>
                <Field label="Header (optional)"><input className="input" value={nodeForm.header} onChange={e => setNodeForm(f => ({ ...f, header: e.target.value }))} placeholder="e.g. Main Menu" /></Field>
                <Field label="Body Message"><textarea className="input resize-none h-16" value={nodeForm.content} onChange={e => setNodeForm(f => ({ ...f, content: e.target.value }))} placeholder="Ask customer to select..." /></Field>
                <Field label="Button Label"><input className="input" value={nodeForm.buttonLabel} onChange={e => setNodeForm(f => ({ ...f, buttonLabel: e.target.value }))} placeholder="e.g. View Options" /></Field>
                <Field label="Footer (optional)"><input className="input" value={nodeForm.footer} onChange={e => setNodeForm(f => ({ ...f, footer: e.target.value }))} placeholder="e.g. Type menu anytime" /></Field>
                <div className="mt-3">
                  <p className="text-sm font-medium text-gray-700 mb-2">List Rows <span className="text-xs text-gray-400">(max 10)</span></p>
                  {nodeForm.sections.map((sec, si) => (
                    <div key={si} className="border border-gray-200 rounded-xl p-3 mb-3">
                      <input className="input text-xs mb-2" value={sec.title} onChange={e => { const s = [...nodeForm.sections]; s[si].title = e.target.value; setNodeForm(f => ({ ...f, sections: s })); }} placeholder="Section title (optional)" />
                      {(sec.rows || []).map((row, ri) => (
                        <div key={ri} className="flex items-start gap-2 p-2 bg-gray-50 rounded-lg mb-2">
                          <div className="flex-1 space-y-1">
                            <input className="input text-xs py-1" value={row.title} onChange={e => updateRow(si, ri, 'title', e.target.value)} placeholder="Row title (max 24 chars)" maxLength={24} />
                            <input className="input text-xs py-1" value={row.description || ''} onChange={e => updateRow(si, ri, 'description', e.target.value)} placeholder="Description (optional)" />
                            <input className="input text-xs py-1 font-mono" value={row.id} onChange={e => updateRow(si, ri, 'id', e.target.value)} placeholder="row_id (unique)" />
                          </div>
                          <button className="text-red-400 px-1 mt-1" onClick={() => removeRow(si, ri)}>✕</button>
                        </div>
                      ))}
                      {(sec.rows?.length || 0) < 10 && <button className="text-xs text-emerald-600 font-medium" onClick={() => addRow(si)}>+ Add Row</button>}
                    </div>
                  ))}
                </div>
              </>
            )}
            {editingNode.data.type === 'condition' && (
              <>
                <Field label="Condition">
                  <textarea className="input resize-none h-20" value={nodeForm.content} onChange={e => setNodeForm(f => ({ ...f, content: e.target.value }))} placeholder={'If order total > 500\nIf payment method = online\nIf customer is new'} />
                </Field>
                <div className="bg-amber-50 rounded-xl p-3 text-xs text-amber-700"><p className="font-semibold mb-1">Supported:</p><p>• If order total {'>'} 500 → edges: Yes / No</p><p>• If payment method = online → Online / COD</p><p>• If customer is new → Yes / No</p></div>
              </>
            )}
            {editingNode.data.type === 'action' && (
              <>
                <Field label="Action">
                  <textarea className="input resize-none h-20" value={nodeForm.content} onChange={e => setNodeForm(f => ({ ...f, content: e.target.value }))} placeholder={'Tag customer as: vip\nTag customer as: loyal\nMark as returning'} />
                </Field>
                <div className="bg-purple-50 rounded-xl p-3 text-xs text-purple-700"><p className="font-semibold mb-1">Actions:</p><p>• Tag customer as: [tag name]</p><p>• Mark as returning</p></div>
              </>
            )}
            {editingNode.data.type === 'delay' && (
              <Field label="Delay Duration">
                <input className="input" value={nodeForm.content} onChange={e => setNodeForm(f => ({ ...f, content: e.target.value }))} placeholder="e.g. Wait 2 hours / Wait 30 minutes / Wait 1 day" />
              </Field>
            )}
          </>
        )}
      </Drawer>

      <Confirm open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => deleteFlow(confirm.id)} title="Delete Flow" message={`Delete "${confirm?.name}"? This cannot be undone.`} danger />
    </div>
  );
}
