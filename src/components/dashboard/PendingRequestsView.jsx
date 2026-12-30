import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Check, X, CalendarClock, Clock, Loader2, ChevronDown, ChevronRight, Trash2, History } from 'lucide-react';
import SessionDatePicker from '@/components/booking/SessionDatePicker';
import { getThumbnailUrl } from '@/lib/thumbnail';
import { getThemeVars } from '@/lib/themeVars';

const STATUS_COLORS = {
  pending: '#FF007F',
  rejected: '#9ca3af',
  accepted_by_studio: '#16a34a',
  studio_proposed: '#f59e0b',
  accepted_by_client: '#16a34a',
  declined_by_client: '#9ca3af',
  expired: '#9ca3af',
};

const STATUS_LABELS = {
  pending: 'Oczekuje',
  rejected: 'Odrzucona',
  accepted_by_studio: 'Zaakceptowana',
  studio_proposed: 'Propozycja wysłana',
  accepted_by_client: 'Zaakceptowana',
  declined_by_client: 'Odrzucona',
  expired: 'Wygasła',
};

const BOOKING_STATUS_COLORS = {
  pending: '#FF007F',
  confirmed: '#16a34a',
  completed: '#2563eb',
  cancelled: '#9ca3af',
};

// Ile pozycji pokazujemy bez rozwijania — resztę chowamy, żeby strona nie rosła.
const PENDING_LIMIT = 5;
const OPEN_LIMIT = 3;
const HISTORY_LIMIT = 10;

/**
 * Combined "Do weryfikacji" view shown inside Rezerwacje (pending mode).
 * Two cards:
 *   1. Oczekujące rezerwacje — confirm / reject (cancel) / propose another time.
 *   2. Prośby o zmianę terminu — open requests on top, resolved ones in a
 *      collapsed history with per-item and bulk delete.
 */
export default function PendingRequestsView({ bookings, artists, t, theme, onConfirmBooking, onOpenBooking, refreshBookings }) {
  const [requests, setRequests] = useState([]);
  const [loadingReqs, setLoadingReqs] = useState(true);
  const [acting, setActing] = useState(null);
  const [proposeMode, setProposeMode] = useState(null); // { kind: 'booking'|'request', id, artistId, duration }
  const [propDate, setPropDate] = useState('');
  const [propTime, setPropTime] = useState('');
  const [propNote, setPropNote] = useState('');
  const [error, setError] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [showAllPending, setShowAllPending] = useState(false);
  const [showAllOpen, setShowAllOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  const loadRequests = async () => {
    try {
      const list = await base44.entities.ChangeRequest.list('-created_date', 200);
      setRequests(list);
    } catch (e) {}
    setLoadingReqs(false);
  };

  useEffect(() => { loadRequests(); }, []);

  // Realtime: refresh change requests when a ChangeRequest event arrives.
  useEffect(() => {
    let unsub;
    try {
      unsub = base44.entities.ChangeRequest.subscribe(() => loadRequests());
    } catch (e) {}
    return () => { if (typeof unsub === 'function') unsub(); };
  }, []);

  const act = async (requestId, action, extra = {}) => {
    setActing(requestId);
    setError(null);
    try {
      const res = await base44.functions.invoke('manageChangeRequest', { action, request_id: requestId, ...extra });
      if (res?.data?.error) throw new Error(res.data.error);
      await loadRequests();
      refreshBookings?.();
    } catch (e) {
      setError(e.message || 'Wystąpił błąd.');
    } finally {
      setActing(null);
    }
  };

  const cancelPropose = () => {
    setProposeMode(null);
    setPropDate('');
    setPropTime('');
    setPropNote('');
  };

  const handlePropose = async (id, kind) => {
    if (!propDate || !propTime) { setError('Wybierz proponowany termin.'); return; }
    setActing(id);
    setError(null);
    try {
      const payload = kind === 'booking'
        ? { action: 'propose_for_booking', booking_id: id, studio_proposed_date: propDate, studio_proposed_time: propTime, studio_note: propNote }
        : { action: 'propose_alternative', request_id: id, studio_proposed_date: propDate, studio_proposed_time: propTime, studio_note: propNote };
      const res = await base44.functions.invoke('manageChangeRequest', payload);
      if (res?.data?.error) throw new Error(res.data.error);
      await loadRequests();
      refreshBookings?.();
      cancelPropose();
    } catch (e) {
      setError(e.message || 'Wystąpił błąd.');
    } finally {
      setActing(null);
    }
  };

  const handleConfirm = async (booking) => {
    setConfirmingId(booking.id);
    try {
      await onConfirmBooking(booking.id, 'confirmed');
    } finally {
      setConfirmingId(null);
    }
  };

  // Odrzucenie oczekującej rezerwacji = anulowanie sesji.
  const handleReject = async (booking) => {
    setRejectingId(booking.id);
    setError(null);
    try {
      await onConfirmBooking(booking.id, 'cancelled');
    } catch (e) {
      setError(e.message || 'Nie udało się anulować rezerwacji.');
    } finally {
      setRejectingId(null);
    }
  };

  const deleteRequest = async (r) => {
    setActing(r.id);
    try {
      await base44.entities.ChangeRequest.delete(r.id);
      setRequests(list => list.filter(x => x.id !== r.id));
    } catch (e) {
      setError('Nie udało się usunąć wpisu z historii.');
    } finally {
      setActing(null);
    }
  };

  const deleteResolved = async () => {
    setActing('bulk');
    setError(null);
    try {
      const resolved = requests.filter(r => r.status !== 'pending' && r.status !== 'studio_proposed');
      await Promise.all(resolved.map(r => base44.entities.ChangeRequest.delete(r.id)));
      setRequests(list => list.filter(r => r.status === 'pending' || r.status === 'studio_proposed'));
    } catch (e) {
      setError('Nie udało się usunąć całej historii.');
    } finally {
      setActing(null);
      setConfirmDeleteAll(false);
    }
  };

  const pendingBookings = bookings.filter(b => b.status === 'pending');
  const openRequests = requests.filter(r => r.status === 'pending' || r.status === 'studio_proposed');
  const resolvedRequests = requests.filter(r => r.status !== 'pending' && r.status !== 'studio_proposed');

  const radius = 'var(--radius)';
  const cardStyle = { border: `0.5px solid ${t.border}`, borderRadius: radius, background: t.bg };
  const actionBtn = { fontFamily: 'var(--font-mono)', fontSize: '9px', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '8px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', borderRadius: radius };

  const cardHeader = (label, count, accentColor) => (
    <div className="flex items-center gap-3 mb-4">
      <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: accentColor }} />
      <p style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', letterSpacing: '0.15em', textTransform: 'uppercase', color: accentColor }}>
        {label}
      </p>
      <div style={{ flex: 1, height: '0.5px', background: t.border }} />
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: t.muted }}>{count}</span>
    </div>
  );

  // Shared inline "propose another time" form.
  const renderProposeForm = (id, kind) => {
    const source = kind === 'booking'
      ? { artistId: proposeMode?.artistId, duration: proposeMode?.duration }
      : { artistId: requests.find(r => r.id === id)?.artist_id, duration: requests.find(r => r.id === id)?.session_duration };
    return (
      <div className="mt-4 pt-4" style={{ borderTop: `0.5px solid ${t.border}`, ...getThemeVars(theme) }}>
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--brand)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '10px' }}>
          ZAPROPONUJ NOWY TERMIN
        </p>
        <SessionDatePicker
          artistId={source.artistId}
          selectedDate={propDate}
          selectedTime={propTime}
          onDateChange={setPropDate}
          onTimeChange={setPropTime}
          durationOverride={source.duration}
        />
        <textarea
          placeholder="Notatka do klienta (opcjonalnie)..."
          value={propNote}
          onChange={e => setPropNote(e.target.value)}
          className="w-full mt-3"
          style={{ background: theme === 'light' ? '#FFFFFF' : 'rgba(255,255,255,0.06)', border: `0.5px solid ${t.border}`, borderRadius: radius, color: t.text, padding: '10px 12px', fontSize: '13px', fontFamily: 'var(--font-body)', outline: 'none', resize: 'vertical', minHeight: '60px' }}
        />
        <div className="flex flex-wrap gap-2 mt-3">
          <button
            onClick={() => handlePropose(id, kind)}
            disabled={acting === id || !propDate || !propTime}
            className="btn-oxblood flex items-center gap-2"
            style={{ borderRadius: radius, opacity: (acting === id || !propDate || !propTime) ? 0.5 : 1 }}
          >
            {acting === id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} WYŚLIJ PROPOZYCJĘ
          </button>
          <button onClick={cancelPropose} className="btn-ghost-parchment" style={{ borderRadius: radius }}>
            ANULUJ
          </button>
        </div>
      </div>
    );
  };

  const renderPendingBooking = (b) => {
    const artist = artists.find(a => a.id === b.artist_id);
    const proposing = proposeMode?.kind === 'booking' && proposeMode.id === b.id;
    return (
      <div key={b.id} style={{ ...cardStyle, padding: '14px', marginBottom: '10px' }}>
        <div className="flex items-center gap-3" style={{ cursor: 'pointer' }} onClick={() => onOpenBooking(b)}>
          <div className="flex-shrink-0 text-center" style={{ minWidth: '46px' }}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '14px', color: BOOKING_STATUS_COLORS[b.status] || 'var(--brand)', letterSpacing: '0.05em' }}>{b.session_time || '—'}</p>
          </div>
          {artist?.photo_url ? (
            <img src={getThumbnailUrl(artist.photo_url, 80, 60)} alt={artist.name} loading="lazy" width={34} height={34} style={{ width: '34px', height: '34px', borderRadius: radius, objectFit: 'cover', border: `0.5px solid ${t.border}`, flexShrink: 0 }} />
          ) : (artist || b.artist_name) ? (
            <div style={{ width: '34px', height: '34px', borderRadius: radius, background: 'rgb(var(--brand-rgb) /0.1)', border: '0.5px solid rgb(var(--brand-rgb) /0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '13px', color: 'var(--brand)' }}>
                {(artist?.name || b.artist_name || '').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
              </span>
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <p style={{ color: t.text, fontSize: '14px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.client_name}</p>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.muted, letterSpacing: '0.06em', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {b.session_date}{b.artist_name ? ` · ${b.artist_name}` : ''}{b.tattoo_placement ? ` · ${b.tattoo_placement}` : ''}
            </p>
            {b.service_name && (
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', letterSpacing: '0.08em', marginTop: '1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: 0.8 }}>
                {b.service_name}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2" style={{ marginTop: '12px' }}>
          {rejectingId === b.id ? (
            <>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.1em', alignSelf: 'center' }}>
                ANULOWAĆ TĘ SESJĘ?
              </span>
              <button
                onClick={() => handleReject(b)}
                disabled={acting === b.id}
                style={{ ...actionBtn, border: '0.5px solid #dc2626', color: '#dc2626', background: 'transparent' }}
              >
                {acting === b.id ? <Loader2 size={11} className="animate-spin" /> : <X size={11} />} TAK, ODRZUĆ
              </button>
              <button onClick={() => setRejectingId(null)} style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent' }}>
                NIE
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => handleConfirm(b)}
                disabled={confirmingId === b.id}
                style={{ ...actionBtn, border: '0.5px solid #16a34a', color: '#16a34a', background: 'transparent', opacity: confirmingId === b.id ? 0.5 : 1 }}
              >
                {confirmingId === b.id ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} POTWIERDŹ
              </button>
              <button
                onClick={() => { setRejectingId(b.id); cancelPropose(); }}
                style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent' }}
              >
                <X size={11} /> ODRZUĆ
              </button>
              <button
                onClick={() => { setProposeMode({ kind: 'booking', id: b.id, artistId: b.artist_id, duration: b.session_duration }); setRejectingId(null); setError(null); }}
                style={{ ...actionBtn, border: '0.5px solid var(--brand)', color: 'var(--brand)', background: 'transparent' }}
              >
                <CalendarClock size={11} /> ZAPROPONUJ TERMIN
              </button>
            </>
          )}
        </div>

        {proposing && renderProposeForm(b.id, 'booking')}
      </div>
    );
  };

  const renderRequestCard = (r) => {
    const isPending = r.status === 'pending';
    const isStudioProposed = r.status === 'studio_proposed';
    const proposing = proposeMode?.kind === 'request' && proposeMode.id === r.id;
    return (
      <div key={r.id} className="p-4" style={{ ...cardStyle, marginBottom: '10px' }}>
        <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
          <div>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', color: t.text, letterSpacing: '0.04em' }}>
              {r.client_name || 'Klient'}
            </p>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, letterSpacing: '0.06em', marginTop: '2px' }}>
              {r.client_email}{r.artist_name ? ` · ${r.artist_name}` : ''}
            </p>
          </div>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: STATUS_COLORS[r.status], letterSpacing: '0.1em', textTransform: 'uppercase', padding: '4px 10px', border: `0.5px solid ${STATUS_COLORS[r.status]}`, borderRadius: radius }}>
            {STATUS_LABELS[r.status] || r.status}
          </span>
        </div>

        {/* Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
          <div className="p-3" style={{ border: `0.5px solid ${t.border}`, borderRadius: radius, background: theme === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)' }}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '4px' }}>
              PIERWOTNY
            </p>
            <p style={{ fontSize: '13px', color: t.text }}>
              {r.original_date} {r.original_time && `· ${r.original_time}`}
            </p>
          </div>
          <div className="p-3" style={{ border: `0.5px solid ${t.border}`, borderRadius: radius, background: theme === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)' }}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '4px' }}>
              KLIENT PROSI O
            </p>
            <p style={{ fontSize: '13px', color: t.text }}>
              {r.requested_date} {r.requested_time && `· ${r.requested_time}`}
            </p>
          </div>
          {(isStudioProposed || r.status === 'accepted_by_client' || r.status === 'declined_by_client') && r.studio_proposed_date && (
            <div className="p-3" style={{ border: '0.5px solid var(--brand)', borderRadius: radius, background: 'rgb(var(--brand-rgb) /0.05)' }}>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '4px' }}>
                STUDIO ZAPROPONOWAŁO
              </p>
              <p style={{ fontSize: '13px', color: t.text }}>
                {r.studio_proposed_date} {r.studio_proposed_time && `· ${r.studio_proposed_time}`}
              </p>
            </div>
          )}
        </div>

        {r.client_note && (
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.muted, marginBottom: '12px', padding: '6px 10px', borderRadius: radius, background: theme === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderLeft: '1px solid var(--brand)' }}>
            Notatka klienta: {r.client_note}
          </p>
        )}

        {isPending && !proposing && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => act(r.id, 'reject')}
              disabled={acting === r.id}
              style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent' }}
            >
              {acting === r.id ? <Loader2 size={11} className="animate-spin" /> : <X size={11} />} ODRZUĆ
            </button>
            <button
              onClick={() => act(r.id, 'accept_requested')}
              disabled={acting === r.id}
              style={{ ...actionBtn, border: '0.5px solid #16a34a', color: '#16a34a', background: 'transparent' }}
            >
              <Check size={11} /> POTWIERDŹ TERMIN KLIENTA
            </button>
            <button
              onClick={() => { setProposeMode({ kind: 'request', id: r.id }); setError(null); }}
              style={{ ...actionBtn, border: '0.5px solid var(--brand)', color: 'var(--brand)', background: 'transparent' }}
            >
              <CalendarClock size={11} /> ZAPROPONUJ INNY TERMIN
            </button>
          </div>
        )}

        {isPending && proposing && renderProposeForm(r.id, 'request')}

        {isStudioProposed && (
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--brand)', letterSpacing: '0.08em' }}>
            <Clock size={10} style={{ display: 'inline', marginRight: '4px' }} />
            Czeka na odpowiedź klienta.
          </p>
        )}
      </div>
    );
  };

  const renderHistoryRow = (r) => {
    const proposed = r.studio_proposed_date
      ? `${r.studio_proposed_date}${r.studio_proposed_time ? ` ${r.studio_proposed_time}` : ''}`
      : `${r.requested_date}${r.requested_time ? ` ${r.requested_time}` : ''}`;
    return (
      <div key={r.id} className="flex items-center justify-between gap-2" style={{ border: `0.5px solid ${t.border}`, borderRadius: radius, padding: '8px 10px', marginBottom: '6px' }}>
        <div className="min-w-0">
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.text, letterSpacing: '0.05em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.client_name || 'Klient'}
            <span style={{ color: STATUS_COLORS[r.status], marginLeft: '6px' }}>· {STATUS_LABELS[r.status] || r.status}</span>
          </p>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.05em', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.original_date}{r.original_time ? ` ${r.original_time}` : ''} → {proposed}
          </p>
        </div>
        <button
          onClick={() => deleteRequest(r)}
          disabled={acting === r.id}
          title="Usuń z historii"
          style={{ background: 'none', border: 'none', color: t.muted, cursor: 'pointer', padding: '4px', flexShrink: 0 }}
        >
          {acting === r.id ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={12} />}
        </button>
      </div>
    );
  };

  const shownPending = showAllPending ? pendingBookings : pendingBookings.slice(0, PENDING_LIMIT);
  const shownOpen = showAllOpen ? openRequests : openRequests.slice(0, OPEN_LIMIT);
  const shownHistory = showAllHistory ? resolvedRequests : resolvedRequests.slice(0, HISTORY_LIMIT);

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-3" style={{ border: '0.5px solid var(--brand)', borderRadius: radius, background: 'rgb(var(--brand-rgb) /0.08)' }}>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--brand)', letterSpacing: '0.08em' }}>⚠ {error}</p>
        </div>
      )}

      {/* Card 1: Oczekujące rezerwacje */}
      <div>
        {cardHeader('OCZEKUJĄCE REZERWACJE', pendingBookings.length, '#FF007F')}
        {pendingBookings.length === 0 ? (
          <div className="py-10 text-center" style={cardStyle}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, letterSpacing: '0.1em' }}>
              ✓ BRAK REZERWACJI DO POTWIERDZENIA
            </p>
          </div>
        ) : (
          <>
            {shownPending.map(renderPendingBooking)}
            {pendingBookings.length > PENDING_LIMIT && (
              <button
                onClick={() => setShowAllPending(v => !v)}
                style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent', width: '100%', justifyContent: 'center' }}
              >
                {showAllPending ? 'POKAŻ MNIEJ' : `POKAŻ WSZYSTKIE (${pendingBookings.length})`}
              </button>
            )}
          </>
        )}
      </div>

      {/* Card 2: Prośby o zmianę terminu */}
      <div>
        {cardHeader('PROŚBY O ZMIANĘ TERMINU', openRequests.length, '#f59e0b')}
        {loadingReqs ? (
          <div className="py-10 text-center" style={cardStyle}>
            <div className="w-8 h-px mx-auto animate-pulse" style={{ background: 'var(--brand)' }} />
          </div>
        ) : openRequests.length === 0 ? (
          <div className="py-10 text-center" style={cardStyle}>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, letterSpacing: '0.1em' }}>
              ✓ BRAK OTWARTYCH PROŚB
            </p>
          </div>
        ) : (
          <>
            {shownOpen.map(renderRequestCard)}
            {openRequests.length > OPEN_LIMIT && (
              <button
                onClick={() => setShowAllOpen(v => !v)}
                style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent', width: '100%', justifyContent: 'center' }}
              >
                {showAllOpen ? 'POKAŻ MNIEJ' : `POKAŻ WSZYSTKIE (${openRequests.length})`}
              </button>
            )}
          </>
        )}

        {/* Historia — zwinięta, żeby nie zajmowała miejsca */}
        {resolvedRequests.length > 0 && (
          <div className="mt-4">
            <button
              onClick={() => setHistoryOpen(v => !v)}
              className="flex items-center gap-2 w-full"
              style={{ ...cardStyle, padding: '10px 12px', cursor: 'pointer' }}
            >
              <History size={12} color={t.muted} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.muted, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                HISTORIA ({resolvedRequests.length})
              </span>
              <span style={{ flex: 1 }} />
              {historyOpen ? <ChevronDown size={13} color={t.muted} /> : <ChevronRight size={13} color={t.muted} />}
            </button>

            {historyOpen && (
              <div className="mt-3">
                {confirmDeleteAll ? (
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.1em' }}>
                      USUNĄĆ CAŁĄ HISTORIĘ ({resolvedRequests.length})?
                    </span>
                    <button onClick={deleteResolved} disabled={acting === 'bulk'} style={{ ...actionBtn, border: '0.5px solid #dc2626', color: '#dc2626', background: 'transparent' }}>
                      {acting === 'bulk' ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />} TAK, USUŃ
                    </button>
                    <button onClick={() => setConfirmDeleteAll(false)} style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent' }}>
                      NIE
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteAll(true)}
                    style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent', marginBottom: '8px' }}
                  >
                    <Trash2 size={11} /> USUŃ CAŁĄ HISTORIĘ
                  </button>
                )}

                {shownHistory.map(renderHistoryRow)}

                {resolvedRequests.length > HISTORY_LIMIT && (
                  <button
                    onClick={() => setShowAllHistory(v => !v)}
                    style={{ ...actionBtn, border: `0.5px solid ${t.border}`, color: t.muted, background: 'transparent', width: '100%', justifyContent: 'center' }}
                  >
                    {showAllHistory ? 'POKAŻ MNIEJ' : `POKAŻ WSZYSTKIE (${resolvedRequests.length})`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}