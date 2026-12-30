import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { FileBarChart } from 'lucide-react';

const monthOptions = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { value, label: d.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' }) };
  });
};

export default function MonthlyReportPanel({ t }) {
  const options = monthOptions();
  const [month, setMonth] = useState(options[0].value);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke('whatsappFeed', { action: 'report_monthly', month });
      setReport(res.data);
    } finally {
      setLoading(false);
    }
  };

  const mono = { fontFamily: 'var(--font-mono)' };

  return (
    <div>
      <p style={{ ...mono, fontSize: '9px', color: t.muted, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '12px' }}>
        RAPORT MIESIĄCA
      </p>

      <div style={{ border: `0.5px solid ${t.border}`, background: t.bg, borderRadius: 'var(--radius)' }}>
        <div className="flex items-center gap-2 px-5 py-4" style={{ borderBottom: `0.5px solid ${t.border}` }}>
          <FileBarChart size={14} color={t.fuchsia} />
          <p style={{ ...mono, fontSize: '10px', color: t.muted, letterSpacing: '0.15em', textTransform: 'uppercase' }}>
            PODSUMOWANIE MIESIĄCA
          </p>
        </div>

        <div className="px-5 py-4">
          <p style={{ color: t.muted, fontSize: '13px', lineHeight: 1.6, marginBottom: '14px' }}>
            Sesje, przychód, wypłaty i dochód, wyniki każdego artysty, sprzedaż sklepu, oferty,
            płatności oraz odwołane sesje i nieobecności.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              style={{
                background: t.bg,
                border: `0.5px solid ${t.border}`,
                borderRadius: 'var(--radius)',
                color: t.text,
                ...mono,
                fontSize: '11px',
                padding: '9px 10px',
                outline: 'none',
              }}
            >
              {options.map((o) => <option key={o.value} value={o.value} style={{ background: t.bg }}>{o.label}</option>)}
            </select>
            <button
              onClick={generate}
              disabled={loading}
              style={{
                padding: '10px 16px',
                background: 'transparent',
                border: `0.5px solid ${t.fuchsia}`,
                color: t.fuchsia,
                ...mono,
                fontSize: '10px',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                borderRadius: 'var(--radius)',
                cursor: loading ? 'wait' : 'pointer',
              }}
            >
              {loading ? 'Liczę…' : 'Przygotuj raport'}
            </button>
          </div>

          {report?.text && (
            <pre style={{
              marginTop: '16px',
              padding: '16px',
              background: 'rgb(var(--brand-rgb) /0.05)',
              border: `0.5px solid ${t.border}`,
              borderRadius: 'var(--radius)',
              color: t.text,
              ...mono,
              fontSize: '11px',
              lineHeight: 1.7,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}>
              {report.text}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}