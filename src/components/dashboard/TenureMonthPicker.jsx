import { MONTHS_FULL } from '@/lib/tenure';

// Wybór miesiąca i roku rozpoczęcia pracy — bez kalendarza i bez pól daty.
export default function TenureMonthPicker({ value, onChange, theme, t }) {
  const [rawYear, rawMonth] = String(value || '').split('-');
  const thisYear = new Date().getFullYear();
  const years = [];
  for (let y = thisYear; y >= 1980; y--) years.push(y);

  const style = {
    background: t.bg,
    border: `0.5px solid ${t.border}`,
    color: t.text,
    fontFamily: 'var(--font-mono)',
    fontSize: '11px',
    padding: '10px',
    outline: 'none',
    borderRadius: 'var(--radius)',
    colorScheme: theme === 'light' ? 'light' : 'dark',
    flex: 1,
    minWidth: 0,
  };

  const setMonth = (month) => onChange(month ? `${rawYear || thisYear}-${month}` : '');
  const setYear = (year) => onChange(year ? `${year}-${rawMonth || '01'}` : '');

  return (
    <div className="flex gap-2">
      <select value={rawMonth || ''} onChange={e => setMonth(e.target.value)} style={style}>
        <option value="">Miesiąc</option>
        {MONTHS_FULL.map((label, i) => (
          <option key={label} value={String(i + 1).padStart(2, '0')}>{label}</option>
        ))}
      </select>
      <select value={rawYear || ''} onChange={e => setYear(e.target.value)} style={style}>
        <option value="">Rok</option>
        {years.map(y => <option key={y} value={String(y)}>{y}</option>)}
      </select>
    </div>
  );
}