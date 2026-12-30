// Publiczna sygnatura opinii: imię i pierwsza litera nazwiska (np. „Anna K.").
export const maskName = (fullName) => {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Klient';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

export const averageRating = (reviews = []) => {
  const rated = reviews.filter((r) => Number(r.rating_overall) > 0);
  if (rated.length === 0) return 0;
  const sum = rated.reduce((total, r) => total + Number(r.rating_overall), 0);
  return Math.round((sum / rated.length) * 10) / 10;
};

export const REVIEW_SORTS = [
  { key: 'newest', label: 'Najnowsze' },
  { key: 'oldest', label: 'Najstarsze' },
  { key: 'highest', label: 'Najwyższe' },
  { key: 'lowest', label: 'Najniższe' },
];

export const sortReviews = (reviews = [], sortKey = 'newest') => {
  const list = [...reviews];
  switch (sortKey) {
    case 'oldest':
      return list.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    case 'highest':
      return list.sort((a, b) => Number(b.rating_overall) - Number(a.rating_overall));
    case 'lowest':
      return list.sort((a, b) => Number(a.rating_overall) - Number(b.rating_overall));
    default:
      return list.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }
};

export const reviewText = (review) => review?.short_review || review?.full_review || '';