import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../../api';
import { Star, MessageSquare, ThumbsUp, Eye, EyeOff, Reply, Trash2, Search, Filter } from 'lucide-react';
import { Spinner, Empty, Pagination, Confirm } from '../../components/ui';

function StarDisplay({ rating, size = 14 }) {
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} size={size} className={i <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'} />
      ))}
    </div>
  );
}

function RatingBar({ label, count, total }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-4 text-gray-600 font-medium">{label}</span>
      <Star size={12} className="text-amber-400 fill-amber-400" />
      <div className="flex-1 bg-gray-100 rounded-full h-2">
        <div className="bg-amber-400 h-2 rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-8 text-gray-500 text-xs text-right">{count}</span>
    </div>
  );
}

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [filterRating, setFilterRating] = useState('');
  const [filterPublished, setFilterPublished] = useState('');
  const [ratingSummary, setRatingSummary] = useState([]);
  const [replyText, setReplyText] = useState({});
  const [replyOpen, setReplyOpen] = useState({});
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15, ...(filterRating && { rating: filterRating }), ...(filterPublished !== '' && { isPublished: filterPublished }) };
      const res = await api.get('/ecommerce/reviews', { params });
      setReviews(res.data.reviews);
      setTotal(res.data.total);
      setPages(res.data.pages);
      setRatingSummary(res.data.ratingSummary || []);
    } catch { toast.error('Failed to load reviews'); }
    finally { setLoading(false); }
  }, [page, filterRating, filterPublished]);

  useEffect(() => { load(); }, [load]);

  const togglePublish = async (review) => {
    try {
      await api.put(`/ecommerce/reviews/${review.id}`, { isPublished: !review.isPublished });
      toast.success(review.isPublished ? 'Review hidden' : 'Review published');
      load();
    } catch { toast.error('Failed to update'); }
  };

  const submitReply = async (reviewId) => {
    const text = replyText[reviewId]?.trim();
    if (!text) return;
    try {
      await api.put(`/ecommerce/reviews/${reviewId}`, { ownerReply: text });
      toast.success('Reply saved');
      setReplyOpen(prev => ({ ...prev, [reviewId]: false }));
      setReplyText(prev => ({ ...prev, [reviewId]: '' }));
      load();
    } catch { toast.error('Failed to save reply'); }
  };

  const deleteReview = async (id) => {
    try {
      await api.delete(`/ecommerce/reviews/${id}`);
      toast.success('Review deleted');
      load();
    } catch { toast.error('Failed to delete'); }
  };

  // Overall stats
  const totalCount = ratingSummary.reduce((s, r) => s + r._count.rating, 0);
  const avgRating = totalCount > 0
    ? (ratingSummary.reduce((s, r) => s + r.rating * r._count.rating, 0) / totalCount).toFixed(1)
    : '0.0';
  const ratingMap = Object.fromEntries(ratingSummary.map(r => [r.rating, r._count.rating]));

  const filtered = search ? reviews.filter(r =>
    r.customer?.name?.toLowerCase().includes(search.toLowerCase()) ||
    r.product?.name?.toLowerCase().includes(search.toLowerCase()) ||
    r.comment?.toLowerCase().includes(search.toLowerCase())
  ) : reviews;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Reviews & Ratings</h1>
          <p className="text-sm text-gray-500 mt-0.5">{total} review{total !== 1 ? 's' : ''} across all products</p>
        </div>
      </div>

      {/* Rating Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-5 flex flex-col items-center justify-center">
          <div className="text-5xl font-bold text-gray-900">{avgRating}</div>
          <StarDisplay rating={Math.round(Number(avgRating))} size={18} />
          <div className="text-sm text-gray-400 mt-1">{totalCount} reviews</div>
        </div>
        <div className="md:col-span-2 bg-white rounded-2xl border border-gray-100 p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Rating Distribution</h3>
          <div className="space-y-2">
            {[5,4,3,2,1].map(r => <RatingBar key={r} label={r} count={ratingMap[r] || 0} total={totalCount} />)}
          </div>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Reviews', value: totalCount, color: 'bg-blue-50 text-blue-700' },
          { label: '5 Star', value: ratingMap[5] || 0, color: 'bg-amber-50 text-amber-700' },
          { label: 'Verified Purchase', value: reviews.filter(r => r.isVerified).length, color: 'bg-emerald-50 text-emerald-700' },
          { label: 'Needs Reply', value: reviews.filter(r => !r.ownerReply).length, color: 'bg-red-50 text-red-700' },
        ].map(s => (
          <div key={s.label} className={`${s.color} rounded-xl p-3`}>
            <div className="text-2xl font-bold">{s.value}</div>
            <div className="text-xs font-medium mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reviews…" className="input pl-9 w-full" />
        </div>
        <select value={filterRating} onChange={e => { setFilterRating(e.target.value); setPage(1); }} className="input w-36">
          <option value="">All Ratings</option>
          {[5,4,3,2,1].map(r => <option key={r} value={r}>{r} Stars</option>)}
        </select>
        <select value={filterPublished} onChange={e => { setFilterPublished(e.target.value); setPage(1); }} className="input w-40">
          <option value="">All Status</option>
          <option value="true">Published</option>
          <option value="false">Hidden</option>
        </select>
      </div>

      {/* Reviews List */}
      {loading ? <div className="flex justify-center py-12"><Spinner /></div> : filtered.length === 0 ? <Empty message="No reviews found" /> : (
        <div className="space-y-4">
          {filtered.map(review => (
            <div key={review.id} className={`bg-white rounded-2xl border p-5 ${!review.isPublished ? 'border-gray-200 opacity-60' : 'border-gray-100'}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <StarDisplay rating={review.rating} />
                    {review.title && <span className="font-semibold text-gray-800 text-sm">{review.title}</span>}
                    {review.isVerified && <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">✓ Verified</span>}
                    {!review.isPublished && <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Hidden</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500">
                    <span className="font-medium text-gray-700">{review.customer?.name || review.customer?.phone}</span>
                    <span>·</span>
                    <span>on <span className="text-gray-700">{review.product?.name}</span></span>
                    <span>·</span>
                    <span>{new Date(review.createdAt).toLocaleDateString('en-IN')}</span>
                  </div>
                  {review.comment && <p className="mt-2 text-sm text-gray-700 leading-relaxed">{review.comment}</p>}
                  {review.ownerReply && (
                    <div className="mt-3 pl-3 border-l-2 border-emerald-300">
                      <div className="text-xs text-emerald-700 font-semibold mb-0.5">Your Reply:</div>
                      <p className="text-sm text-gray-600">{review.ownerReply}</p>
                    </div>
                  )}
                  {replyOpen[review.id] && (
                    <div className="mt-3 flex gap-2">
                      <textarea
                        value={replyText[review.id] || ''}
                        onChange={e => setReplyText(prev => ({ ...prev, [review.id]: e.target.value }))}
                        placeholder="Write your reply…"
                        className="input flex-1 text-sm h-20 resize-none"
                      />
                      <div className="flex flex-col gap-1">
                        <button onClick={() => submitReply(review.id)} className="btn-primary text-xs px-3 py-1.5">Save</button>
                        <button onClick={() => setReplyOpen(prev => ({ ...prev, [review.id]: false }))} className="btn-secondary text-xs px-3 py-1.5">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => setReplyOpen(prev => ({ ...prev, [review.id]: !prev[review.id] }))} className="btn-icon text-blue-500" title="Reply">
                    <Reply size={15} />
                  </button>
                  <button onClick={() => togglePublish(review)} className="btn-icon" title={review.isPublished ? 'Hide' : 'Publish'}>
                    {review.isPublished ? <EyeOff size={15} className="text-gray-400" /> : <Eye size={15} className="text-emerald-500" />}
                  </button>
                  <button onClick={() => setConfirm({ id: review.id })} className="btn-icon text-red-400"><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pages > 1 && <div className="mt-4"><Pagination page={page} pages={pages} onChange={setPage} /></div>}

      <Confirm open={!!confirm} title="Delete Review" message="This will permanently delete the review." onConfirm={() => { deleteReview(confirm.id); setConfirm(null); }} onCancel={() => setConfirm(null)} />
    </div>
  );
}
