import { NavLink, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import toast from 'react-hot-toast';
import {
  LayoutDashboard, ShoppingCart, Package, Users,
  Radio, FileText, Hash, Zap, BarChart2, Settings, MessageSquare,
  ChevronLeft, ChevronRight, Lock, LogOut, Headphones, TrendingUp,
  Star, Tag, BookOpen, ClipboardList, Heart, Gift, ShoppingBag,
} from 'lucide-react';

const NAV = [
  { to: '/',             Icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/orders',       Icon: ShoppingCart,    label: 'Orders',        perm: 'orders' },
  { to: '/products',     Icon: Package,         label: 'Products',      perm: 'products' },
  { to: '/bundles',      Icon: Gift,            label: 'Bundles',       perm: 'products',  feature: 'bundles' },
  { to: '/catalogs',     Icon: BookOpen,        label: 'Catalogs',      perm: 'products' },
  { to: '/customers',    Icon: Users,           label: 'Customers',     perm: 'customers' },
  { to: '/reviews',      Icon: Star,            label: 'Reviews',       perm: 'customers' },
  { to: '/coupons',      Icon: Tag,             label: 'Coupons',       feature: 'coupons' },
  { to: '/enquiries',    Icon: ClipboardList,   label: 'Bulk Enquiries', feature: 'bulk_enquiry' },
  { to: '/enquiry-templates', Icon: FileText,   label: 'Enquiry Forms' },
  { to: '/wishlists',    Icon: Heart,           label: 'Wishlists',     feature: 'wishlist' },
  { to: '/broadcasts',   Icon: Radio,           label: 'Broadcasts',    feature: 'broadcasts' },
  { to: '/templates',    Icon: FileText,        label: 'Templates',     feature: 'broadcasts' },
  { to: '/keywords',     Icon: Hash,            label: 'Keywords' },
  { to: '/flows',        Icon: Zap,             label: 'Flow Builder',  feature: 'flows' },
  { to: '/support',      Icon: Headphones,      label: 'Support Inbox' },
  { to: '/analytics',    Icon: BarChart2,       label: 'Analytics',     feature: 'analytics' },
  { to: '/settings',     Icon: Settings,        label: 'Settings',      ownerOnly: true },
];

const PLAN_STYLE = {
  Starter: 'bg-sky-100 text-sky-700',
  Growth:  'bg-amber-100 text-amber-700',
  Pro:     'bg-purple-100 text-purple-700',
};

export default function Sidebar() {
  const { user, business, plan, logout, hasFeature, isOwner, canAccess, sidebarOpen, toggleSidebar } = useAuthStore();
  const navigate = useNavigate();
  const handleLogout = () => { logout(); navigate('/login'); toast.success('Logged out'); };

  return (
    <>
      {!sidebarOpen && (
        <div className="w-14 h-screen bg-white border-r border-gray-100 flex flex-col items-center py-4 gap-1 shadow-sm flex-shrink-0">
          <button onClick={toggleSidebar} className="w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white mb-2 hover:bg-emerald-700 transition-colors">
            <ChevronRight size={16} />
          </button>
          {NAV.map(item => {
            const { Icon } = item;
            const locked = item.feature && !hasFeature(item.feature);
            if (item.ownerOnly && !isOwner()) return null;
            return (
              <NavLink key={item.to} to={locked ? '#' : item.to} onClick={locked ? e => e.preventDefault() : undefined} title={item.label}
                className={({ isActive }) => `w-9 h-9 flex items-center justify-center rounded-xl transition-all ${isActive && !locked ? 'bg-emerald-50 text-emerald-700' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-700'} ${locked ? 'opacity-30 cursor-not-allowed' : ''}`}>
                <Icon size={18} />
              </NavLink>
            );
          })}
        </div>
      )}
      {sidebarOpen && (
        <aside className="h-screen bg-white border-r border-gray-100 flex flex-col shadow-sm flex-shrink-0" style={{ width: 232 }}>
          <div className="px-4 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-emerald-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <ShoppingBag size={14} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-gray-900 text-sm leading-tight truncate">{business?.name}</div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium inline-block mt-0.5 ${PLAN_STYLE[plan?.name] || 'bg-gray-100 text-gray-500'}`}>{plan?.name || 'Free'}</span>
              </div>
              <button onClick={toggleSidebar} className="btn-icon text-gray-400 flex-shrink-0"><ChevronLeft size={16} /></button>
            </div>
          </div>
          <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
            {NAV.map(item => {
              if (item.ownerOnly && !isOwner()) return null;
              if (item.perm && !canAccess(item.perm) && !isOwner()) return null;
              const locked = item.feature && !hasFeature(item.feature);
              const { Icon } = item;
              return (
                <NavLink key={item.to} to={locked ? '#' : item.to}
                  onClick={locked ? e => { e.preventDefault(); toast.error('Upgrade your plan to unlock this feature'); } : undefined}
                  className={({ isActive }) => locked ? 'nav-item-inactive opacity-40 cursor-not-allowed' : isActive ? 'nav-item-active' : 'nav-item-inactive'}>
                  <Icon size={17} className="flex-shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {locked && <Lock size={12} className="opacity-50 flex-shrink-0" />}
                </NavLink>
              );
            })}
          </nav>
          {plan?.name !== 'Pro' && isOwner() && (
            <div className="mx-3 mb-3 p-3 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp size={13} className="text-emerald-700" />
                <p className="text-xs font-semibold text-emerald-800">Upgrade to {plan?.name === 'Starter' ? 'Growth' : 'Pro'}</p>
              </div>
              <p className="text-xs text-emerald-600 mb-2">Unlock coupons, bundles, loyalty & more</p>
              <NavLink to="/settings?tab=billing" className="flex items-center justify-center bg-emerald-600 text-white text-xs font-medium py-1.5 rounded-lg hover:bg-emerald-700 transition-colors">Upgrade Plan</NavLink>
            </div>
          )}
          <div className="px-3 py-3 border-t border-gray-100">
            <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-gray-50 transition-colors">
              <div className="w-7 h-7 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-semibold text-xs flex-shrink-0">{user?.name?.[0]?.toUpperCase()}</div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-gray-800 truncate">{user?.name}</div>
                <div className="text-xs text-gray-400 truncate capitalize">{user?.role}</div>
              </div>
              <button onClick={handleLogout} className="btn-icon text-gray-400 hover:text-red-500 flex-shrink-0" title="Logout"><LogOut size={15} /></button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
