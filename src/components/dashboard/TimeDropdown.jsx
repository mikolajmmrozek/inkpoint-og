const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTE_OPTIONS = ['00', '15', '30', '45'];

// Godziny jako dwa natywne selecty (godzina : minuta) — wspólne dla grafiku i przerw.
export default function TimeDropdown({ value, onChange, border, text }) {
  const parts = (value || '09:00').split(':');
  const h = parts[0] || '09';
  const m = MINUTE_OPTIONS.includes(parts[1]) ? parts[1] : '00';
  const setH = (newH) => onChange(`${newH}:${m}`);
  const setM = (newM) => onChange(`${h}:${newM}`);

  const selectStyle = {
    background: text === '#F5F0EB' ? '#1a1a1a' : '#FFFFFF',
    border: `0.5px solid ${border}`,
    borderRadius: 'var(--radius)',
    color: text,
    padding: '6px 8px',
    fontSize: '14px',
    outline: 'none',
    fontFamily: 'var(--font-body)',
    cursor: 'pointer',
    appearance: 'none',
    WebkitAppearance: 'none',
    flex: 1,
    minWidth: 0,
  };

  return (
    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
      <select value={h} onChange={e => setH(e.target.value)} style={selectStyle}>
        {HOUR_OPTIONS.map(hh => <option key={hh} value={hh}>{hh}</option>)}
      </select>
      <span style={{ color: text, fontSize: '14px', flexShrink: 0 }}>:</span>
      <select value={m} onChange={e => setM(e.target.value)} style={selectStyle}>
        {MINUTE_OPTIONS.map(mm => <option key={mm} value={mm}>{mm}</option>)}
      </select>
    </div>
  );
}