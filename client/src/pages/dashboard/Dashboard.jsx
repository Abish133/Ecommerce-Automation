import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import useAuthStore from '../../store/authStore';
import { Hand, AlertTriangle, ShoppingCart, IndianRupee, Users, Package, Calendar, Clock } from 'lucide-react';
import { Spinner, StatusBadge, StatCard } from '../../components/ui';
import toast from 'react-hot-toast';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Filler } from 'chart.js';
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [sparkline, setSparkline] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user, business, plan, token } = useAuthStore();
  const wsRef = useRef(null);

  const loadStats = () => {
    Promise.all([api.get('/analytics/dashboard'), api.get('/analytics/revenue?days=7')])
      .then(([r, s]) => { setStats(r.data); setSparkline(s.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();

    // WebSocket for real-time new order notifications
    if (token) {
      const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/support?token=${token}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.type === 'new_order') {
            toast.success(`🛒 New order! ${data.order.orderNumber} — ₹${data.order.total?.toLocaleString()}`, { duration: 6000, icon: '🛒' });
            loadStats();
            // Play notification sound
            try { new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAA...').play().catch(() => {}); } catch {}
          }
        } catch {}
      };

      const ping = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' })); }, 30000);
      return () => { clearInterval(ping); ws.close(); };
    }
  }, [token]);

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size="lg" /></div>;

  const fmt = (n) => n >= 100000 ? `₹${(n/100000).toFixed(1)}L` : n >= 1000 ? `₹${(n/1000).toFixed(1)}k` : `₹${n || 0}`;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">{greeting}, {user?.name?.split(' ')[0]} <Hand size={24} className="text-amber-400" /></h1>
          <p className="text-sm text-gray-400 mt-0.5">{business?.name} · <span className="font-medium">{plan?.name} Plan</span></p>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-sm text-gray-400">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
      </div>

      {/* Alerts */}
      {stats?.lowStockProducts > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <AlertTriangle size={20} className="text-amber-600 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800">{stats.lowStockProducts} product{stats.lowStockProducts > 1 ? 's' : ''} running low on stock</p>
            <p className="text-xs text-amber-600">Restock soon to avoid losing sales</p>
          </div>
          <Link to="/products" className="text-xs font-medium text-amber-700 bg-amber-100 px-3 py-1.5 rounded-lg hover:bg-amber-200 transition-colors flex-shrink-0">View →</Link>
        </div>
      )}
      {stats?.pendingOrders > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <ShoppingCart size={20} className="text-blue-600 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-blue-800">{stats.pendingOrders} order{stats.pendingOrders > 1 ? 's' : ''} waiting for confirmation</p>
          </div>
          <Link to="/orders?status=pending" className="text-xs font-medium text-blue-700 bg-blue-100 px-3 py-1.5 rounded-lg hover:bg-blue-200 transition-colors flex-shrink-0">Review →</Link>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Revenue card with sparkline */}
        <div className="card col-span-2 xl:col-span-1 flex flex-col gap-1">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center"><IndianRupee size={16} className="text-emerald-600" /></div>
            <p className="text-xs text-gray-400 font-medium">Revenue This Month</p>
          </div>
          <p className="text-2xl font-bold text-gray-900">{fmt(stats?.revenue?.thisMonth)}</p>
          <p className="text-xs text-gray-400">Total: {fmt(stats?.revenue?.total)}</p>
          {sparkline.length > 0 && (
            <div className="mt-2 h-10">
              <Line
                data={{ labels: sparkline.map(() => ''), datasets: [{ data: sparkline.map(d => d.revenue), borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.1)', fill: true, tension: 0.4, pointRadius: 0, borderWidth: 1.5 }] }}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } } }}
              />
            </div>
          )}
        </div>
        <StatCard icon={<ShoppingCart size={20} />} label="Orders This Month" value={stats?.orders?.thisMonth || 0} sub={`${stats?.orders?.total || 0} total orders`} growth={stats?.orders?.growth} iconBg="bg-blue-50" iconColor="text-blue-600" />
        <StatCard icon={<Users size={20} />} label="Total Customers" value={stats?.customers?.total || 0} sub={`${stats?.customers?.newThisMonth || 0} new this month`} iconBg="bg-purple-50" iconColor="text-purple-600" />
        <StatCard icon={<Package size={20} />} label="Active Products" value={stats?.products?.active || 0} sub={`${stats?.products?.total || 0} total · ${stats?.lowStockProducts || 0} low stock`} iconBg="bg-amber-50" iconColor="text-amber-600" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Recent Orders */}
        <div className="card xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Recent Orders</h2>
            <Link to="/orders" className="text-xs text-emerald-600 hover:text-emerald-700 font-medium">View all →</Link>
          </div>
          {stats?.recentOrders?.length ? (
            <div className="space-y-2">
              {stats.recentOrders.map(o => (
                <div key={o.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <ShoppingCart size={14} className="text-emerald-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{o.orderNumber}</p>
                    <p className="text-xs text-gray-400">{o.customer?.name || o.customer?.phone}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-bold text-gray-900">₹{o.total}</p>
                    <StatusBadge status={o.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <ShoppingCart size={24} className="text-gray-300" />
              </div>
              <p className="text-sm text-gray-400">No orders yet. Create your first order!</p>
              <Link to="/orders" className="btn-primary text-xs mt-3 inline-flex">+ New Order</Link>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          {/* Today's Appointments */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-gray-800 flex items-center gap-1.5"><Calendar size={16} className="text-amber-500" /> Today's Schedule</h2>
              <Link to="/appointments" className="text-xs text-emerald-600 font-medium">View all →</Link>
            </div>
            {stats?.todayAppointments?.length ? (
              <div className="space-y-2">
                {stats.todayAppointments.map(a => (
                  <div key={a.id} className="flex items-center gap-2.5 p-2.5 bg-amber-50 rounded-xl">
                    <div className="w-7 h-7 bg-amber-200 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Clock size={12} className="text-amber-700" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-800 truncate">{a.service}</p>
                      <p className="text-[10px] text-gray-500">{a.customer?.name || a.customer?.phone} · {new Date(a.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    {a.price > 0 && <span className="text-xs font-semibold text-gray-700">₹{a.price}</span>}
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-gray-400 text-center py-4">No appointments today</p>}
          </div>

          {/* Low Stock Products */}
          {stats?.lowStockProductsList?.length > 0 && (
            <div className="card">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-gray-800 flex items-center gap-1.5"><AlertTriangle size={16} className="text-amber-500" /> Low Stock</h2>
                <Link to="/products" className="text-xs text-emerald-600 font-medium">Manage →</Link>
              </div>
              <div className="space-y-2">
                {stats.lowStockProductsList.map(p => (
                  <div key={p.id} className="flex items-center gap-2.5">
                    {p.image ? <img src={p.image} alt={p.name} className="w-7 h-7 rounded-lg object-cover border border-gray-100" /> : <div className="w-7 h-7 bg-gray-50 rounded-lg flex items-center justify-center"><Package size={12} className="text-gray-300" /></div>}
                    <p className="text-xs text-gray-700 flex-1 truncate">{p.name}</p>
                    <span className={`text-xs font-bold ${p.stock === 0 ? 'text-red-500' : 'text-amber-500'}`}>{p.stock} left</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top Products */}
          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-gray-800">Top Products</h2>
              <Link to="/products" className="text-xs text-emerald-600 font-medium">View all →</Link>
            </div>
            {stats?.topProducts?.length ? (
              <div className="space-y-2.5">
                {stats.topProducts.slice(0, 4).map((p, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-gray-200 w-5 text-center">#{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-700 truncate">{p.name}</p>
                      <div className="mt-1 h-1 bg-gray-100 rounded-full">
                        <div className="h-full bg-emerald-400 rounded-full transition-all" style={{ width: `${Math.min(100, (p._sum.quantity / (stats.topProducts[0]?._sum?.quantity || 1)) * 100)}%` }} />
                      </div>
                    </div>
                    <span className="text-xs text-gray-400 flex-shrink-0">{p._sum.quantity}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-gray-400 py-4 text-center">No sales data yet</p>}
          </div>

          {/* Quick Actions */}
          <div className="card">
            <h2 className="font-semibold text-gray-800 mb-3">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'New Order', icon: ShoppingCart, to: '/orders', color: 'bg-blue-50 text-blue-700 hover:bg-blue-100' },
                { label: 'Add Product', icon: Package, to: '/products', color: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
                { label: 'Customers', icon: Users, to: '/customers', color: 'bg-purple-50 text-purple-700 hover:bg-purple-100' },
                { label: 'Book Appt', icon: Calendar, to: '/appointments', color: 'bg-amber-50 text-amber-700 hover:bg-amber-100' },
              ].map(a => (
                <Link key={a.to} to={a.to} className={`flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-colors ${a.color}`}>
                  <a.icon size={20} />
                  <span className="text-xs font-medium">{a.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
