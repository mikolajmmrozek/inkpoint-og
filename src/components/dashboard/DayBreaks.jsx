import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Trash2, Coffee } from 'lucide-react';
import { getBreaksForDay } from '@/lib/availability';

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTE_OPTIONS = ['00', '15', '30', '45'];

// Przerwy jednego dnia grafiku tygodniowego — wyświetlane pod tym dniem,
// zawsze chronologicznie; każdy dzień ma własną liczbę przerw.
export default function DayBreaks({ day, artistId, records, onChanged, adding, onClose, t }) {
  const [from, setFrom] = useState('12:00');
  const [to, setTo] = useState('12:30');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const border = t?.border || '#262626';
  const muted = t?.muted || 'rgba(245,240,235,0.4)';
  const text = t?.text || '#F5F0EB';

  const breaks = getBreaksForDay(records, artistId, day);

  const selectStyle = {
    background: 'transparent',
    border: `0.5px solid ${border}`,
    borderRadius: 'var(--radius)',
    color: text,
    padding: '5px 6px',
    fontFamily: 'var(--font-mono)',
    fontSize: '9px',
    letterSpacing: '0.06em',
    outline: 'none',
    cursor: 'pointer',
    colorScheme: t?.bg === '#FFFFFF' ? 'light' : 'dark',
  };

  const timeSelect = (value, onChange) => {
    const [h, m] = (value || '12:00').split(':');
    return (
      <div className="flex items-center gap-1">
        <select value={h} onChange={e => onChange(`${e.target.value}:${m}`)} style={selectStyle}>
          {HOUR_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <span style={{ color: muted }}>:</span>
        <select value={MINUTE_OPTIONS.includes(m) ? m : '00'} onChange={e => onChange(`${h}:${e.target.value}`)} style={selectStyle}>
          {MINUTE_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
    );
  };

  const add = async () => {
    setError('');
    if (!from || !to || to <= from) { setError('Godzina „do” musi być późniejsza niż „od”.'); return; }
    setBusy(true);
    try {
      await base44.entities.ArtistAvailability.create({
        artist_id: artistId,
        type: 'break',
        scope: 'artist',
        day_of_week: day,
        start_time: from,
        end_time: to,
        is_available: false,
        note: 'Przerwa',
      });
      await onChanged();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setBusy(true);
    try {
      await base44.entities.ArtistAvailability.delete(id);
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  if (!adding && breaks.length === 0) return null;

  return (
    <div style={{ paddingLeft: '40px', paddingBottom: '6px' }}>
      {breaks.map(b => (
        <div key={b.id} className="flex items-center gap-2" style={{ padding: '1px 0' }}>
          <Coffee size={9} color="var(--brand)" />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: text, letterSpacing: '0.05em' }}>
            {b.start_time}–{b.end_time}
          </span>
          <button onClick={() => remove(b.id)} disabled={busy} title="Usuń przerwę" style={{ background: 'none', border: 'none', cursor: 'pointer', color: muted, padding: 0, display: 'flex' }}>
            <Trash2 size={10} />
          </button>
        </div>
      ))}

      {adding && (
        <div className="flex flex-wrap items-center gap-2" style={{ marginTop: '5px' }}>
          {timeSelect(from, setFrom)}
          <span style={{ color: muted, fontSize: '11px' }}>–</span>
          {timeSelect(to, setTo)}
          <button
            onClick={add}
            disabled={busy}
            style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '5px 10px', border: `0.5px solid var(--brand)`, color: 'var(--brand)', background: 'transparent', cursor: 'pointer', borderRadius: 'var(--radius)', opacity: busy ? 0.5 : 1 }}
          >
            Dodaj
          </button>
          <button
            onClick={onClose}
            style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '5px 10px', border: `0.5px solid ${border}`, color: muted, background: 'transparent', cursor: 'pointer', borderRadius: 'var(--radius)' }}
          >
            Anuluj
          </button>
        </div>
      )}

      {error && (
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', letterSpacing: '0.05em', marginTop: '5px' }}>{error}</p>
      )}
    </div>
  );
}