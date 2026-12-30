import { base44 } from '@/api/base44Client';
import { Smartphone, ExternalLink } from 'lucide-react';

const STEPS = [
  'Kliknij „Połącz WhatsApp” i potwierdź numer telefonu administratora.',
  'W Agents → WhatsApp przypisz numer firmowy do agenta Gatekeeper.',
  'Napisz do niego „co nowego” — odczyta nieprzeczytane powiadomienia z panelu i poda linki.',
];

export default function WhatsAppConnectCard({ t }) {
  const connectUrl = base44.agents.getWhatsAppConnectURL('Gatekeeper');

  return (
    <div style={{ border: `0.5px solid ${t.cardBorder}`, background: t.cardBg, borderRadius: 'var(--radius)', padding: '20px' }}>
      <div className="flex items-center gap-2 mb-4">
        <Smartphone size={14} color="var(--brand)" />
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, letterSpacing: '0.15em', textTransform: 'uppercase' }}>
          KANAŁ WHATSAPP
        </p>
      </div>

      <p style={{ color: t.text, fontSize: '14px', lineHeight: 1.6, marginBottom: '14px' }}>
        Gatekeeper odpowiada na WhatsAppie jak w panelu: czyta dane, proponuje zmiany i czeka na Twoje potwierdzenie.
        Powiadomienia czyta bezpośrednio z panelu i pokazuje je, gdy o nie poprosisz. Poproś też o podsumowanie miesiąca.
      </p>

      <a
        href={connectUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2"
        style={{
          padding: '11px 18px',
          background: 'var(--brand)',
          color: 'var(--btn-text)',
          fontFamily: 'var(--font-mono)',
          fontSize: '10px',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          borderRadius: 'var(--radius)',
          textDecoration: 'none',
        }}
      >
        Połącz WhatsApp <ExternalLink size={11} />
      </a>

      <ol style={{ marginTop: '18px', paddingLeft: 0, listStyle: 'none' }}>
        {STEPS.map((step, i) => (
          <li key={i} className="flex gap-3" style={{ marginBottom: '9px' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--brand)', flexShrink: 0, paddingTop: '2px' }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span style={{ color: t.muted, fontSize: '13px', lineHeight: 1.5 }}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}