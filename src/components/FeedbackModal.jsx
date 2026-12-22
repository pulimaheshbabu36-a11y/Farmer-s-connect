import React, { useEffect, useState } from 'react';
import { MessageCircleQuestion, Star, Send, X, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { apiFetch } from '../api';
import FarmAiIcon from './FarmAiIcon';

export default function FeedbackModal({ user, onClose, onOpenAiGuide }) {
  const [type, setType] = useState('query'); // 'query' | 'feedback'
  const [rating, setRating] = useState(5);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  async function loadMyItems() {
    setLoading(true);
    try {
      const res = await apiFetch('/api/feedback/my');
      setItems(res.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMyItems();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type,
          rating: type === 'feedback' ? rating : null,
          subject,
          message,
        }),
      });
      setItems((prev) => [res.item, ...prev]);
      setSubject('');
      setMessage('');
      setStatusMsg(
        res.emailSent
          ? `Your ${type} was sent to the Administrator's mail and logged for clarification!`
          : `Your ${type} has been sent to the Administrator! You will see their clarification below once they reply.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-stone-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between bg-emerald-800 px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <MessageCircleQuestion className="h-5 w-5 text-amber-300" />
            <div>
              <h3 className="text-base font-extrabold">Queries &amp; Feedback</h3>
              <p className="text-xs text-emerald-100">
                Sent directly to the Farmer&apos;s Connect Admin ({user.name})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-emerald-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {onOpenAiGuide && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
              <div className="text-xs text-emerald-950">
                <strong>Need an instant answer?</strong> Ask Kisan AI Website Guide in your language right now, or send your query/doubt below to the Admin.
              </div>
              <button
                type="button"
                onClick={onOpenAiGuide}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 shrink-0"
              >
                <FarmAiIcon className="h-4 w-4 text-white" />
                Ask AI Guide Now
              </button>
            </div>
          )}

          {/* Submit Query / Feedback Form */}
          <form onSubmit={handleSubmit} className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('query')}
                className={`rounded-xl py-2 text-xs font-bold border transition ${
                  type === 'query'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-stone-300 bg-white text-stone-700'
                }`}
              >
                ❓ Ask Admin a Query
              </button>
              <button
                type="button"
                onClick={() => setType('feedback')}
                className={`rounded-xl py-2 text-xs font-bold border transition ${
                  type === 'feedback'
                    ? 'border-amber-500 bg-amber-400 text-stone-900'
                    : 'border-stone-300 bg-white text-stone-700'
                }`}
              >
                ⭐ Share Website Feedback
              </button>
            </div>

            {type === 'feedback' && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-700">Your Rating:</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-0.5"
                      aria-label={`${n} stars`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          n <= rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                {type === 'query' ? 'Query Topic / Subject *' : 'Feedback Title *'}
              </label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={
                  type === 'query'
                    ? 'e.g., How to update shop location or product availability?'
                    : 'e.g., Easy to find nearby fertilizers'
                }
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                {type === 'query' ? 'Describe Your Query *' : 'Your Feedback *'}
              </label>
              <textarea
                required
                rows="3"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your question or suggestion for the Admin..."
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {statusMsg && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900">
                {statusMsg}
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Sending to Admin...' : `Submit ${type === 'query' ? 'Query' : 'Feedback'}`}
            </button>
          </form>

          {/* Past Queries & Admin Clarifications */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-stone-900">
                My Submitted Queries, Doubts &amp; Admin Clarifications ({items.length})
              </h4>
              <button
                type="button"
                onClick={loadMyItems}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-50"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>
            {loading ? (
              <p className="text-xs text-stone-500">Loading your history...</p>
            ) : items.length === 0 ? (
              <p className="text-xs text-stone-500">You haven&apos;t submitted any queries or feedback yet.</p>
            ) : (
              items.map((item) => (
                <div key={item.id} className="rounded-2xl border border-stone-200 p-4 space-y-2 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          item.type === 'feedback'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span className="text-sm font-extrabold text-stone-900">{item.subject}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.status === 'clarified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      {item.status === 'clarified' ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Clarified by Admin
                        </>
                      ) : (
                        <>
                          <Clock className="h-3 w-3" /> Pending Review
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-stone-700">{item.message}</p>
                  {item.rating && (
                    <div className="text-xs font-bold text-amber-600">Rating: {'★'.repeat(item.rating)}</div>
                  )}
                  {item.admin_reply && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-950">
                      <div className="font-extrabold text-emerald-800 mb-0.5">Admin Clarification:</div>
                      <div>{item.admin_reply}</div>
                    </div>
                  )}
                  <div className="text-[10px] text-stone-400">
                    Sent {new Date(item.created_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
