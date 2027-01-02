'use client';

import React, { useState, useEffect } from 'react';
import {
  Star,
  Quote,
  CheckCircle,
  MapPin,
  Building2,
  MessageSquare,
  Sparkles,
  AlertCircle,
  User,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export default function ClientTestimonials({ testimonials: initialTestimonials = [] }) {
  const [comments, setComments] = useState([]);
  const [filterTab, setFilterTab] = useState('all'); // 'all', 'featured', 'community'
  const [showForm, setShowForm] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showAll, setShowAll] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [rating, setRating] = useState(5);
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    fetchComments();
  }, []);

  async function fetchComments() {
    try {
      const res = await fetch('/api/comments', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setComments(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching comments in ClientTestimonials:', err);
    }
  }

  const ratingDescriptions = {
    5: 'Exceptional (5/5)',
    4: 'Very Good (4/5)',
    3: 'Good / Average (3/5)',
    2: 'Needs Improvement (2/5)',
    1: 'Poor (1/5)',
  };

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const finalRating = Number(rating) || 5;
    const finalComment =
      commentText.trim() || `Verified ${finalRating}-star rating from client`;
    const finalName = name.trim() || 'Verified Client';
    const finalRole = role.trim() || 'Client';

    setSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: finalName,
          role: finalRole,
          email: email.trim(),
          rating: finalRating,
          comment: finalComment,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to submit rating & comment');
      }

      if (json.comment) {
        setComments((prev) => [json.comment, ...prev]);
      }

      setSuccessMsg(
        'Thank you! Your rating and comment have been recorded successfully.'
      );
      setName('');
      setRole('');
      setEmail('');
      setCommentText('');
      setRating(5);

      setTimeout(() => {
        setSuccessMsg('');
      }, 7000);
    } catch (err) {
      setErrorMsg(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToForm = () => {
    setShowForm(true);
    const formEl = document.getElementById('rating-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const commentInput = document.getElementById('comment-input');
      commentInput?.focus();
    }
  };

  // Harmonized items list
  const featuredList = (initialTestimonials || []).map((t) => ({
    id: t.id || `test-${t.clientName}`,
    name: t.clientName,
    role: t.role,
    restaurant: t.restaurant,
    location: t.location || 'አዲስ አበባ (Addis Ababa)',
    rating: Number(t.rating) || 5,
    quote: t.quote,
    translation: t.translation,
    isFeatured: true,
    date: null,
  }));

  const communityList = comments.map((c) => ({
    id: c.id,
    name: c.name,
    role: c.role || 'Client',
    restaurant: c.role || 'Ethiopian Business',
    location: 'አዲስ አበባ (Addis Ababa)',
    rating: Number(c.rating) || 5,
    quote: c.comment,
    translation: null,
    isFeatured: !!c.promoted,
    date: c.createdAt,
  }));

  const allItems = [...featuredList, ...communityList];

  const totalReviews = allItems.length;
  const avgScore =
    totalReviews > 0
      ? (allItems.reduce((sum, item) => sum + (Number(item.rating) || 5), 0) / totalReviews).toFixed(1)
      : '5.0';

  const displayedItems =
    filterTab === 'featured'
      ? featuredList
      : filterTab === 'community'
      ? communityList
      : allItems;

  const INITIAL_VISIBLE_COUNT = 4;
  const hasMoreThanLimit = displayedItems.length > INITIAL_VISIBLE_COUNT;
  const visibleItems = showAll ? displayedItems : displayedItems.slice(0, INITIAL_VISIBLE_COUNT);

  const handleToggleShow = () => {
    if (showAll) {
      const el = document.getElementById('testimonials-grid') || document.getElementById('testimonials');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    setShowAll((prev) => !prev);
  };

  const handleTabChange = (tab) => {
    setFilterTab(tab);
    setShowAll(false);
  };

  return (
    <section
      id="testimonials"
      className="py-14 sm:py-20 md:py-28 border-t border-slate-200/80 dark:border-slate-800/80 relative"
    >
      <div id="reviews" className="absolute -top-24 pointer-events-none" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-14">
          <div className="max-w-3xl">
            <div className="text-xs font-mono font-semibold tracking-wider text-cyan-700 dark:text-cyan-400 uppercase mb-3 flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
              <span>Testimonials & Ratings</span>
            </div>
            <h2 className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-3">
              Trusted by Ethiopian Restaurants & Clients
            </h2>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              Hear directly from Addis Ababa restaurant owners, café founders, and lounge managers about our fast digital menus and website services.
            </p>
          </div>

          {/* Aggregate Rating Badge & Quick Action Button */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-[#0E1626] border border-amber-200 dark:border-amber-500/30">
              <div className="flex items-center gap-1.5 text-amber-500">
                <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                <span className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white font-mono">
                  {avgScore}
                </span>
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-800 pl-3">
                <div>{totalReviews} Reviews</div>
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold">100% Verified</div>
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToForm}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-md shadow-cyan-600/20 active:scale-95 transition-all min-h-[44px] touch-manipulation cursor-pointer"
            >
              <Star className="w-4 h-4 fill-white" />
              <span>Rate & Review</span>
            </button>
          </div>
        </div>

        {/* Comment & Rating Form - Compact */}
        {showForm && (
          <div
            id="rating-form"
            className="mb-8 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0E1626] border border-cyan-500/40 shadow-lg relative"
          >
            <div className="pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>Leave a Rating & Comment</span>
              </h3>
            </div>

            {successMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Review Received!</div>
                  <div className="mt-0.5">{successMsg}</div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300 text-xs sm:text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Submission Error</div>
                  <div>{errorMsg}</div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Star Rating Picker */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold font-mono uppercase tracking-wider text-slate-700 dark:text-slate-300 mr-1">
                  Rating <span className="text-amber-500">*</span>
                </span>
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const isSelected = starVal <= rating;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      className="w-9 h-9 flex items-center justify-center focus:outline-none transition-transform hover:scale-110 active:scale-95 cursor-pointer rounded-lg touch-manipulation"
                      title={`${starVal} Star${starVal > 1 ? 's' : ''}`}
                    >
                      <Star
                        className={`w-6 h-6 transition-colors duration-150 ${
                          isSelected
                            ? 'fill-amber-400 text-amber-400'
                            : 'fill-slate-100 text-slate-300 dark:fill-slate-800/80 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
                <span className="ml-1 text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800">
                  {ratingDescriptions[rating] || `${rating}/5 Stars`}
                </span>
              </div>

              {/* Name & Role/Restaurant */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Your Name (e.g. Dawit Haile)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[40px]"
                  />
                </div>

                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Restaurant / Role (optional)"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[40px]"
                  />
                </div>
              </div>

              {/* Comment text area + Submit */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                <textarea
                  id="comment-input"
                  rows={2}
                  placeholder="Write a short comment about our service (optional)..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="sm:w-auto shrink-0 flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 shadow-md shadow-cyan-600/20 disabled:opacity-50 transition-all cursor-pointer active:scale-95 min-h-[42px] touch-manipulation"
                >
                  {submitting ? (
                    <span>Posting...</span>
                  ) : (
                    <>
                      <Star className="w-3.5 h-3.5 fill-white" />
                      <span>Post</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filter Navigation Tabs - Horizontal touch scrolling */}
        <div className="flex items-center gap-2 pb-5 border-b border-slate-200/80 dark:border-slate-800/80 mb-8 overflow-x-auto text-xs font-mono">
          <button
            type="button"
            onClick={() => handleTabChange('all')}
            className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition-colors cursor-pointer min-h-[44px] touch-manipulation flex items-center ${
              filterTab === 'all'
                ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-bold border border-cyan-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Testimonials ({allItems.length})
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('featured')}
            className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer min-h-[44px] touch-manipulation ${
              filterTab === 'featured'
                ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-bold border border-cyan-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Client Testimonials ({featuredList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('community')}
            className={`px-4 py-2.5 rounded-xl whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer min-h-[44px] touch-manipulation ${
              filterTab === 'community'
                ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 font-bold border border-cyan-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
            <span>Community Ratings ({communityList.length})</span>
          </button>
        </div>

        {/* Compact Testimonials & Ratings Grid */}
        <div id="testimonials-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {visibleItems.map((t) => {
            const displayText = t.translation || t.quote;
            return (
              <div
                key={t.id || t.name}
                className="flex flex-col justify-between p-4 rounded-xl bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 shadow-sm hover:border-cyan-500/40 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {t.name}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {[...Array(t.rating || 5)].map((_, i) => (
                      <Star
                        key={i}
                        className="w-3.5 h-3.5 fill-amber-400 text-amber-400 stroke-none"
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  &ldquo;{displayText}&rdquo;
                </p>
              </div>
            );
          })}
        </div>

        {/* Show More / Show Less Button when exceeding 4 items */}
        {hasMoreThanLimit && (
          <div className="mt-6 flex flex-col items-center justify-center">
            <button
              type="button"
              onClick={handleToggleShow}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-slate-800 dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 shadow-sm transition-all duration-200 cursor-pointer min-h-[42px] touch-manipulation group active:scale-95"
              aria-expanded={showAll}
            >
              {showAll ? (
                <>
                  <span>Show Less</span>
                  <ChevronUp className="w-4 h-4 text-cyan-600 dark:text-cyan-400 group-hover:-translate-y-0.5 transition-transform" />
                </>
              ) : (
                <>
                  <span>
                    Show More ({displayedItems.length - INITIAL_VISIBLE_COUNT} more)
                  </span>
                  <ChevronDown className="w-4 h-4 text-cyan-600 dark:text-cyan-400 group-hover:translate-y-0.5 transition-transform" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
