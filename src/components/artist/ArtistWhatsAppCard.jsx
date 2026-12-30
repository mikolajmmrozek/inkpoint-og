import { base44 } from '@/api/base44Client';
import { Smartphone, ExternalLink } from 'lucide-react';

const STEPS = [
  'Kliknij „Połącz WhatsApp” i potwierdź swój numer telefonu.',
  'Napisz do Gatekeepera — zna Twój grafik, sesje i sprzedaż.',
  'Każdą zmianę w danych potwierdzasz osobno, tak jak w panelu.',
];

// Kanał WhatsApp dla artysty — ten sam agent co w panelu (GatekeeperArtist).
export default function ArtistWhatsAppCard({ t }) {
  const connectUrl = base44.agents.getWhatsAppConnectURL('GatekeeperArtist');

  return (
    <div className="p-6" style={{ border: `0.5px solid ${t.cardBorder}`, background: t.cardBg, borderRadius: 'var(--radius)' }}>
      <div className="flex items-center gap-2 mb-4">
        <Smartphone size={14} color="var(--brand)" />
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--brand)', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
          WHATSAPP
        </p>
      </div>

      <p style={{ color: t.text, fontSize: '14px', lineHeight: 1.6, marginBottom: '14px' }}>
        Ten sam Gatekeeper, którego masz w panelu, odpowiada też na WhatsAppie — Twój grafik, sesje, sprzedaż i kalendarz.
      </p>

      <a
        href={connectUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2"
        style={{
          padding: '10px 16px',
          background: 'var(--brand)',
          color: 'var(--btn-text)',
          fontFamily: 'var(--font-mono)',
          fontSize: '9px',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          borderRadius: 'var(--radius)',
          textDecoration: 'none',
        }}
      >
        Połącz WhatsApp <ExternalLink size={10} />
      </a>

      <ol style={{ marginTop: '16px', paddingLeft: 0, listStyle: 'none' }}>
        {STEPS.map((step, i) => (
          <li key={i} className="flex gap-3" style={{ marginBottom: '8px' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--brand)', flexShrink: 0, paddingTop: '2px' }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span style={{ color: t.muted, fontSize: '12px', lineHeight: 1.5 }}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}