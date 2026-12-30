import { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { RefreshCw, ArrowUpRight } from 'lucide-react';

const STATUS = {
  pending: { label: 'W kolejce', color: '#eab308' },
  delivered: { label: 'Przekazane', color: '#16a34a' },
};

export default function WhatsAppFeedList({ t }) {
  const [data, setData] = useState({ pending: 0, items: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('whatsappFeed', { action: 'overview' });
      setData({ pending: res.data?.pending || 0, items: res.data?.items || [] });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div style={{ border: `0.5px solid ${t.cardBorder}`, background: t.cardBg, borderRadius: 'var(--radius)' }}>
      <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `0.5px solid ${t.cardBorder}` }}>
        <div>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, letterSpacing: '0.15em', textTransform: 'uppercase' }}>
            KOLEJKA POWIADOMIEŃ
          </p>
          <p style={{ color: t.text, fontSize: '13px', marginTop: '3px' }}>
            {loading ? 'Wczytywanie…' : `${data.pending} oczekuje na WhatsApp`}
          </p>
        </div>
        <button
          onClick={load}
          style={{ background: 'none', border: `0.5px solid ${t.border}`, borderRadius: 'var(--radius)', padding: '8px', cursor: 'pointer', color: t.muted, display: 'flex' }}
          title="Odśwież"
        >
          <RefreshCw size={12} />
        </button>
      </div>

      {!loading && data.items.length === 0 && (
        <p style={{ padding: '20px', fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, letterSpacing: '0.08em' }}>
          Brak wpisów — nowe powiadomienia pojawią się tutaj automatycznie.
        </p>
      )}

      {data.items.map((item, i) => {
        const status = STATUS[item.status] || STATUS.pending;
        return (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 px-5 py-3"
            style={{ borderBottom: i < data.items.length - 1 ? `0.5px solid ${t.rowBorder}` : 'none' }}
          >
            <div className="min-w-0">
              <p style={{ color: t.text, fontSize: '13px', fontWeight: 500 }}>{item.title}</p>
              {item.message && (
                <p style={{ color: t.muted, fontSize: '12px', marginTop: '2px', lineHeight: 1.4 }}>{item.message}</p>
              )}
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.muted, marginTop: '4px', letterSpacing: '0.05em' }}>
                {item.link_path}
                {item.created_date ? ` · ${new Date(item.created_date).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase', color: status.color, border: `0.5px solid ${status.color}`, padding: '3px 7px', borderRadius: 'var(--radius)' }}>
                {status.label}
              </span>
              {item.link_path && (
                <a href={item.link_path} target="_blank" rel="noreferrer" style={{ color: t.muted, display: 'flex' }} title="Otwórz w panelu">
                  <ArrowUpRight size={13} />
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}