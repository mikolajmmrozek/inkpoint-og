// Staż pracy liczony z miesiąca i roku rozpoczęcia (format "YYYY-MM").
// Dzięki temu lata doświadczenia aktualizują się same z każdą rocznicą.

export const MONTHS_FULL = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
];

export function parseTenureStart(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!year || month < 1 || month > 12) return null;
  return { year, month };
}

// Pełne lata od podanej daty (rocznica liczona od początku miesiąca).
export function tenureYears(value) {
  const start = parseTenureStart(value);
  if (!start) return null;
  const now = new Date();
  let years = now.getFullYear() - start.year;
  if (now.getMonth() + 1 < start.month) years -= 1;
  return Math.max(0, years);
}

export function yearsWord(n) {
  if (n === 1) return 'rok';
  return [2, 3, 4].includes(n) ? 'lata' : 'lat';
}

// Etykieta stażu: najpierw liczymy z daty rozpoczęcia, w ostateczności ręczna liczba lat.
export function experienceLabel(careerStart, fallbackYears) {
  const years = tenureYears(careerStart);
  if (years !== null) return `${years} ${yearsWord(years)}`;
  const fallback = Number(fallbackYears);
  if (fallbackYears !== '' && fallbackYears !== null && fallbackYears !== undefined && Number.isFinite(fallback)) {
    return `${fallback} ${yearsWord(fallback)}`;
  }
  return '';
}