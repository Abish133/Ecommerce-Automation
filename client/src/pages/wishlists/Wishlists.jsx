import { useEffect, useState, useCallback } from 'react';
import api from '../../api';
import { Heart, Package } from 'lucide-react';
import { Spinner, Empty } from '../../components/ui';

export default function Wishlists() {
  const [wishlists, setWishlists] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/ecommerce/wishlists');
      setWishlists(res.data);
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Group by product
  const byProduct = wishlists.reduce((acc, w) => {
    const id = w.productId;
    if (!acc[id]) acc[id] = { product: w.product, customers: [] };
    acc[id].customers.push(w.customer);
    return acc;
  }, {});

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Customer Wishlists</h1>
        <p className="text-sm text-gray-500 mt-0.5">{wishlists.length} items saved by {new Set(wishlists.map(w => w.customerId)).size} customers</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Total Saves', value: wishlists.length, color: 'bg-pink-50 text-pink-700' },
          { label: 'Unique Customers', value: new Set(wishlists.map(w => w.customerId)).size, color: 'bg-blue-50 text-blue-700' },
          { label: 'Products Saved', value: Object.keys(byProduct).length, color: 'bg-purple-50 text-purple-700' },
        ].map(s => (
          <div key={s.label} className={`${s.color} rounded-xl p-3`}><div className="text-2xl font-bold">{s.value}</div><div className="text-xs font-medium mt-0.5">{s.label}</div></div>
        ))}
      </div>

      {loading ? <div className="flex justify-center py-12"><Spinner /></div> : Object.keys(byProduct).length === 0 ? <Empty message="No wishlist data yet" /> : (
        <div className="space-y-3">
          {Object.entries(byProduct).sort((a, b) => b[1].customers.length - a[1].customers.length).map(([id, { product, customers }]) => (
            <div key={id} className="bg-white rounded-2xl border border-gray-100 p-4">
              <div className="flex items-center gap-3">
                {product?.image ? <img src={product.image} alt={product?.name} className="w-12 h-12 rounded-lg object-cover" /> : <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center"><Package size={20} className="text-gray-400" /></div>}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900">{product?.name || 'Unknown Product'}</span>
                    <span className="flex items-center gap-1 text-pink-500 text-sm font-medium"><Heart size={13} fill="currentColor" /> {customers.length}</span>
                  </div>
                  <div className="text-sm text-gray-500">₹{product?.price?.toLocaleString()}</div>
                  <div className="text-xs text-gray-400 mt-1">Saved by: {customers.slice(0, 3).map(c => c.name || c.phone).join(', ')}{customers.length > 3 ? ` +${customers.length - 3} more` : ''}</div>
                </div>
                {!product?.isActive || product?.stock === 0 ? <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Out of stock</span> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
