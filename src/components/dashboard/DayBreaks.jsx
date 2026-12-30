import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Check, X, Coffee } from 'lucide-react';
import { getBreaksForDay } from '@/lib/availability';
import TimeDropdown from '@/components/dashboard/TimeDropdown';
import BreakRow from '@/components/dashboard/BreakRow';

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

  const save = async (id, startTime, endTime) => {
    setError('');
    if (endTime <= startTime) { setError('Godzina „do” musi być późniejsza niż „od”.'); return; }
    setBusy(true);
    try {
      await base44.entities.ArtistAvailability.update(id, { start_time: startTime, end_time: endTime });
      await onChanged();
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
        <BreakRow
          key={b.id}
          brk={b}
          onSave={save}
          onDelete={remove}
          busy={busy}
          border={border}
          text={text}
          muted={muted}
        />
      ))}

      {adding && (
        <div className="flex items-center" style={{ gap: '6px', paddingTop: '6px' }}>
          <div style={{ width: '34px', flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
            <Coffee size={11} color="var(--brand)" />
          </div>
          <div style={{ width: '84px' }}>
            <TimeDropdown value={from} onChange={setFrom} border={border} text={text} />
          </div>
          <div style={{ width: '84px' }}>
            <TimeDropdown value={to} onChange={setTo} border={border} text={text} />
          </div>
          <button
            onClick={add}
            disabled={busy}
            title="Dodaj przerwę"
            style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px', border: '0.5px solid var(--brand)', color: 'var(--brand)', background: 'rgb(var(--brand-rgb) /0.08)', cursor: 'pointer', borderRadius: 'var(--radius)', opacity: busy ? 0.5 : 1 }}
          >
            <Check size={11} />
          </button>
          <button
            onClick={onClose}
            title="Anuluj"
            style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px', border: `0.5px solid ${border}`, color: muted, background: 'transparent', cursor: 'pointer', borderRadius: 'var(--radius)' }}
          >
            <X size={11} />
          </button>
        </div>
      )}

      {error && (
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', letterSpacing: '0.05em', paddingTop: '5px', paddingLeft: '40px' }}>{error}</p>
      )}
    </div>
  );
}