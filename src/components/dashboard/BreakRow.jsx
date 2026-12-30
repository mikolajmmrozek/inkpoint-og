import { useState } from 'react';
import { Check, X, Coffee } from 'lucide-react';
import TimeDropdown from '@/components/dashboard/TimeDropdown';

// Zapisana przerwa dnia — godziny w takich samych okienkach jak grafik dnia,
// potwierdzenie (ptaszek) i usunięcie (x) w tej samej linii.
export default function BreakRow({ brk, onSave, onDelete, busy, border, text, muted }) {
  const [from, setFrom] = useState(brk.start_time || '12:00');
  const [to, setTo] = useState(brk.end_time || '12:30');

  const iconBtn = (color, brand) => ({
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '6px',
    border: `0.5px solid ${brand ? 'var(--brand)' : border}`,
    color,
    background: brand ? 'rgb(var(--brand-rgb) /0.08)' : 'transparent',
    cursor: busy ? 'default' : 'pointer',
    borderRadius: 'var(--radius)',
    opacity: busy ? 0.5 : 1,
  });

  return (
    <div className="flex items-center" style={{ gap: '6px', paddingTop: '4px' }}>
      <div style={{ width: '34px', flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
        <Coffee size={11} color="var(--brand)" />
      </div>
      <div style={{ width: '84px' }}>
        <TimeDropdown value={from} onChange={setFrom} border={border} text={text} />
      </div>
      <div style={{ width: '84px' }}>
        <TimeDropdown value={to} onChange={setTo} border={border} text={text} />
      </div>
      <button onClick={() => onSave(brk.id, from, to)} disabled={busy} title="Zapisz przerwę" style={iconBtn('var(--brand)', true)}>
        <Check size={11} />
      </button>
      <button onClick={() => onDelete(brk.id)} disabled={busy} title="Usuń przerwę" style={iconBtn(muted, false)}>
        <X size={11} />
      </button>
    </div>
  );
}