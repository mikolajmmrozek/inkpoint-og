import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Trash2, Coffee, Check, X } from 'lucide-react';
import { getBreaksForDay } from '@/lib/availability';
import TimeDropdown from '@/components/dashboard/TimeDropdown';

// Przerwy jednego dnia grafiku tygodniowego — pod tym dniem, zawsze chronologicznie;
// każdy dzień ma własną liczbę przerw.
export default function DayBreaks({ day, artistId, records, onChanged, adding, onClose, t }) {
  const [from, setFrom] = useState('12:00');
  const [to, setTo] = useState('12:30');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const border = t?.border || '#262626';
  const muted = t?.muted || 'rgba(245,240,235,0.4)';
  const text = t?.text || '#F5F0EB';

  const breaks = getBreaksForDay(records, artistId, day);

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
    <div style={{ paddingBottom: '8px' }}>
      {breaks.map(b => (
        <div key={b.id} className="flex items-center gap-2" style={{ paddingLeft: '40px', paddingTop: '3px' }}>
          <Coffee size={10} color="var(--brand)" style={{ flexShrink: 0 }} />
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: text, letterSpacing: '0.06em' }}>
            {b.start_time}–{b.end_time}
          </span>
          <button
            onClick={() => remove(b.id)}
            disabled={busy}
            title="Usuń przerwę"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: muted, padding: 0, display: 'flex' }}
          >
            <Trash2 size={10} />
          </button>
        </div>
      ))}

      {adding && (
        <div className="flex flex-wrap items-center gap-2" style={{ paddingTop: '6px' }}>
          <div style={{ width: '84px' }}>
            <TimeDropdown value={from} onChange={setFrom} border={border} text={text} />
          </div>
          <span style={{ color: muted, fontSize: '11px' }}>–</span>
          <div style={{ width: '84px' }}>
            <TimeDropdown value={to} onChange={setTo} border={border} text={text} />
          </div>
          <button
            onClick={add}
            disabled={busy}
            title="Dodaj przerwę"
            style={{ display: 'flex', alignItems: 'center', gap: '4px', fontFamily: 'var(--font-mono)', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '6px 10px', border: `0.5px solid var(--brand)`, color: 'var(--brand)', background: 'transparent', cursor: 'pointer', borderRadius: 'var(--radius)', opacity: busy ? 0.5 : 1, whiteSpace: 'nowrap' }}
          >
            <Check size={10} /> Dodaj
          </button>
          <button
            onClick={onClose}
            title="Anuluj"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px', border: `0.5px solid ${border}`, color: muted, background: 'transparent', cursor: 'pointer', borderRadius: 'var(--radius)' }}
          >
            <X size={11} />
          </button>
        </div>
      )}

      {error && (
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', letterSpacing: '0.05em', paddingTop: '5px' }}>{error}</p>
      )}
    </div>
  );
}