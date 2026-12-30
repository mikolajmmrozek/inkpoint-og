import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { averageRating, maskName, REVIEW_SORTS, reviewText, sortReviews } from '@/lib/reviews';

const PAGE_SIZE = 20;

function Stars({ value, size = 14 }) {
  return (
    <div style={{ fontSize: `${size}px`, letterSpacing: '2px' }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} style={{ color: s <= value ? 'var(--brand)' : 'rgb(var(--foreground-rgb) / 0.15)' }}>★</span>
      ))}
    </div>
  );
}

// Przeglądarka wszystkich opublikowanych opinii — średnia, liczba, filtr ocen i sortowanie.
export default function AllReviewsModal({ open, onClose, reviews = [] }) {
  const [sortKey, setSortKey] = useState('newest');
  const [ratingFilter, setRatingFilter] = useState(0);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [sortKey, ratingFilter, open]);

  const average = averageRating(reviews);
  const counts = useMemo(() => {
    const map = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => { if (map[r.rating_overall] !== undefined) map[r.rating_overall] += 1; });
    return map;
  }, [reviews]);

  const shown = useMemo(() => {
    const filtered = ratingFilter ? reviews.filter((r) => Number(r.rating_overall) === ratingFilter) : reviews;
    return sortReviews(filtered, sortKey);
  }, [reviews, ratingFilter, sortKey]);

  if (!open) return null;

  const mono = { fontFamily: 'var(--font-mono)' };
  const chip = (active) => ({
    ...mono,
    fontSize: '9px',
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    padding: '7px 12px',
    cursor: 'pointer',
    border: `0.5px solid ${active ? 'var(--brand)' : 'hsl(var(--border))'}`,
    color: active ? 'var(--brand)' : 'rgb(var(--foreground-rgb) / 0.6)',
    background: 'transparent',
    borderRadius: 'var(--radius)',
  });

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-3 sm:p-6"
      style={{ background: 'rgba(0,0,0,0.85)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Wszystkie opinie"
    >
      <div
        className="w-full max-w-3xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'hsl(var(--card))', border: '0.5px solid hsl(var(--border))', borderRadius: 'var(--radius)', maxHeight: '90vh' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6" style={{ borderBottom: '0.5px solid hsl(var(--border))', flexShrink: 0 }}>
          <div>
            <p style={{ ...mono, fontSize: '9px', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--brand)', marginBottom: '8px' }}>
              CO MÓWIĄ KLIENCI
            </p>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', lineHeight: 1, letterSpacing: '0.04em', color: 'hsl(var(--foreground))' }}>
              Wszystkie opinie
            </h3>
            <div className="flex items-center gap-3 flex-wrap" style={{ marginTop: '12px' }}>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', lineHeight: 1, color: 'var(--brand)' }}>
                {average.toFixed(1)}
              </span>
              <Stars value={Math.round(average)} size={15} />
              <span style={{ ...mono, fontSize: '9px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgb(var(--foreground-rgb) / 0.6)' }}>
                {reviews.length} {reviews.length === 1 ? 'opinia' : 'opinii'}
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Zamknij" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgb(var(--foreground-rgb) / 0.6)', padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Filtry i sortowanie */}
        <div className="p-5 sm:px-6 space-y-3" style={{ borderBottom: '0.5px solid hsl(var(--border))', flexShrink: 0 }}>
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => setRatingFilter(0)} style={chip(ratingFilter === 0)}>
              Wszystkie ({reviews.length})
            </button>
            {[5, 4, 3, 2, 1].map((value) => (
              <button key={value} type="button" onClick={() => setRatingFilter(value)} style={chip(ratingFilter === value)}>
                {value}★ ({counts[value]})
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span style={{ ...mono, fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgb(var(--foreground-rgb) / 0.45)' }}>
              Sortuj:
            </span>
            {REVIEW_SORTS.map((option) => (
              <button key={option.key} type="button" onClick={() => setSortKey(option.key)} style={chip(sortKey === option.key)}>
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Lista */}
        <div className="overflow-y-auto flex-1">
          {shown.length === 0 ? (
            <p style={{ padding: '32px 24px', fontSize: '14px', color: 'rgb(var(--foreground-rgb) / 0.6)' }}>
              Brak opinii w tym filtrze.
            </p>
          ) : (
            shown.slice(0, visible).map((review, index) => (
              <div key={review.id} style={{ padding: '20px 24px', borderBottom: index < shown.length - 1 ? '0.5px solid hsl(var(--border))' : 'none' }}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <Stars value={review.rating_overall} />
                  <p style={{ ...mono, fontSize: '8px', letterSpacing: '0.08em', color: 'rgb(var(--foreground-rgb) / 0.4)' }}>
                    {review.created_date ? new Date(review.created_date).toLocaleDateString('pl-PL') : ''}
                  </p>
                </div>
                {reviewText(review) && (
                  <p style={{ color: 'rgb(var(--foreground-rgb) / 0.78)', fontSize: '14px', lineHeight: 1.7, margin: '10px 0 12px', fontStyle: 'italic' }}>
                    „{reviewText(review)}"
                  </p>
                )}
                <div className="flex items-center gap-3">
                  <div style={{ width: '20px', height: '1px', background: 'var(--brand)' }} />
                  <p style={{ ...mono, fontSize: '9px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--brand)' }}>
                    {maskName(review.client_name)}
                  </p>
                  {review.artist_name && (
                    <p style={{ ...mono, fontSize: '8px', letterSpacing: '0.08em', color: 'rgb(var(--foreground-rgb) / 0.55)' }}>
                      · {review.artist_name}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Stopka */}
        <div className="flex items-center justify-between gap-3 p-5 sm:px-6" style={{ borderTop: '0.5px solid hsl(var(--border))', flexShrink: 0 }}>
          {shown.length > visible ? (
            <button type="button" onClick={() => setVisible((v) => v + PAGE_SIZE)} className="btn-ghost-parchment" style={{ fontSize: '10px' }}>
              POKAŻ WIĘCEJ ({shown.length - visible})
            </button>
          ) : (
            <span style={{ ...mono, fontSize: '8px', letterSpacing: '0.08em', color: 'rgb(var(--foreground-rgb) / 0.4)' }}>
              {shown.length} z {reviews.length} opinii
            </span>
          )}
          <button type="button" onClick={onClose} className="btn-oxblood" style={{ padding: '10px 20px', fontSize: '9px' }}>
            ZAMKNIJ
          </button>
        </div>
      </div>
    </div>
  );
}