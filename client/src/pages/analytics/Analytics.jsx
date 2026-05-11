import { useEffect, useState } from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import api from '../../api';
import { Spinner } from '../../components/ui';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend, Filler);

const STATUS_COLORS = {
  pending: '#f59e0b', confirmed: '#3b82f6', processing: '#8b5cf6',
  shipped: '#6366f1', delivered: '#10b981', cancelled: '#ef4444', returned: '#f97316',
};

export default function Analytics() {
  const [stats, setStats] = useState(null);
  const [chart, setChart] = useState([]);
  const [orderStats, setOrderStats] = useState(null);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/analytics/dashboard'),
      api.get(`/analytics/revenue?days=${days}`),
      api.get(`/analytics/order-stats?days=${days}`),
    ])
      .then(([s, c, o]) => { setStats(s.data); setChart(c.data); setOrderStats(o.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [days]);

  if (loading) return <div className="flex items-center justify-center h-full"><Spinner size="lg" /></div>;

  const revenueData = {
    labels: chart.map(d => new Date(d.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })),
    datasets: [{ label: 'Revenue (₹)', data: chart.map(d => d.revenue), borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.08)', fill: true, tension: 0.4, pointRadius: 3, pointHoverRadius: 5 }]
  };

  const orderCountData = {
    labels: (orderStats?.orderChart || []).map(d => new Date(d.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })),
    datasets: [{ label: 'Orders', data: (orderStats?.orderChart || []).map(d => d.orders), backgroundColor: 'rgba(59,130,246,0.7)', borderRadius: 4 }]
  };

  const breakdown = orderStats?.breakdown || [];
  const doughnutData = {
    labels: breakdown.map(b => b.status.charAt(0).toUpperCase() + b.status.slice(1)),
    datasets: [{ data: breakdown.map(b => b.count), backgroundColor: breakdown.map(b => STATUS_COLORS[b.status] || '#9ca3af'), borderWidth: 2, borderColor: '#fff' }]
  };
  const totalOrders = breakdown.reduce((s, b) => s + b.count, 0);

  const chartOptions = { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: '#f3f4f6' } }, x: { grid: { display: false } } } };
  const barOptions = { ...chartOptions, plugins: { legend: { display: false } } };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Analytics</h1><p className="text-sm text-gray-400">Business performance overview</p></div>
        <div className="flex gap-2">
          {[7, 30, 90].map(d => <button key={d} className={`btn text-xs px-3 py-1.5 ${days === d ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setDays(d)}>{d}D</button>)}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', val: `₹${stats?.revenue?.total?.toFixed(0) || 0}`, sub: `₹${stats?.revenue?.thisMonth?.toFixed(0) || 0} this month`, color: 'text-emerald-600' },
          { label: 'Total Orders', val: stats?.orders?.total || 0, sub: `${stats?.orders?.thisMonth || 0} this month`, color: 'text-blue-600' },
          { label: 'Customers', val: stats?.customers?.total || 0, sub: `${stats?.customers?.newThisMonth || 0} new`, color: 'text-purple-600' },
          { label: 'Pending Orders', val: stats?.pendingOrders || 0, sub: 'Need action', color: 'text-amber-600' },
        ].map(s => (
          <div key={s.label} className="card">
            <p className="text-xs text-gray-400 font-medium">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0">Revenue Trend</h2>
            <span className="text-xs text-gray-400">Last {days} days</span>
          </div>
          <Line data={revenueData} options={chartOptions} height={100} />
        </div>
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title mb-0">Orders per Day</h2>
            <span className="text-xs text-gray-400">Last {days} days</span>
          </div>
          <Bar data={orderCountData} options={barOptions} height={100} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Status Breakdown */}
        <div className="card">
          <h2 className="section-title">Order Status Breakdown</h2>
          {totalOrders > 0 ? (
            <>
              <div className="flex justify-center mb-4">
                <div style={{ width: 180, height: 180, position: 'relative' }}>
                  <Doughnut data={doughnutData} options={{ responsive: true, cutout: '65%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw} (${totalOrders ? Math.round(ctx.raw/totalOrders*100) : 0}%)` } } } }} />
                  <div style={{ position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)', textAlign:'center' }}>
                    <p className="text-2xl font-bold text-gray-900">{totalOrders}</p>
                    <p className="text-xs text-gray-400">Total</p>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                {breakdown.filter(b => b.count > 0).map(b => (
                  <div key={b.status} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[b.status] }} />
                      <span className="text-sm text-gray-600 capitalize">{b.status}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${Math.round(b.count/totalOrders*100)}%`, backgroundColor: STATUS_COLORS[b.status] }} />
                      </div>
                      <span className="text-sm font-semibold text-gray-900 w-6 text-right">{b.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : <p className="text-sm text-gray-400 text-center py-8">No orders yet</p>}
        </div>

        <div className="card">
          <h2 className="section-title">Top Products</h2>
          {stats?.topProducts?.length ? (
            <div className="space-y-3">
              {stats.topProducts.map((p, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-sm font-bold text-gray-300 w-5">#{i + 1}</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">{p.name}</p>
                    <div className="mt-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(100, (p._sum.quantity / (stats.topProducts[0]?._sum?.quantity || 1)) * 100)}%` }} />
                    </div>
                  </div>
                  <span className="text-sm text-gray-500">{p._sum.quantity} sold</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-gray-400">No sales data yet</p>}
        </div>

        <div className="card">
          <h2 className="section-title">Stock Status</h2>
          <div className="space-y-3">
            {[
              { label: 'Total Products', val: stats?.products?.total || 0, color: 'bg-gray-200' },
              { label: 'Active Products', val: stats?.products?.active || 0, color: 'bg-emerald-400' },
              { label: 'Low Stock', val: stats?.lowStockProducts || 0, color: 'bg-amber-400' },
              { label: 'Out of Stock', val: (stats?.products?.total || 0) - (stats?.products?.active || 0), color: 'bg-red-400' },
            ].map(s => (
              <div key={s.label} className="flex items-center justify-between py-2 border-b border-gray-50">
                <div className="flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${s.color}`} /><span className="text-sm text-gray-600">{s.label}</span></div>
                <span className="font-semibold text-gray-900">{s.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
