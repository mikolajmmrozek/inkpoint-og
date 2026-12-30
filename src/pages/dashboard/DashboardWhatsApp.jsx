import { useTheme } from './Dashboard';
import WhatsAppConnectCard from '@/components/dashboard/whatsapp/WhatsAppConnectCard';

export default function DashboardWhatsApp() {
  const { theme } = useTheme();

  const t = theme === 'light'
    ? { text: '#111111', muted: 'rgba(0,0,0,0.6)', border: '#E5E5E5', cardBg: '#FFFFFF', cardBorder: '#E5E5E5', rowBorder: '#EFEFEF' }
    : { text: '#F5F0EB', muted: 'rgba(245,240,235,0.7)', border: '#262626', cardBg: 'rgba(255,255,255,0.06)', cardBorder: '#262626', rowBorder: '#262626' };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--brand)', letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: '8px' }}>
          GATEKEEPER
        </p>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '34px', color: t.text, lineHeight: 1, letterSpacing: '0.02em' }}>
          WHATSAPP
        </h1>
        <p style={{ color: t.muted, fontSize: '14px', marginTop: '10px', maxWidth: '620px', lineHeight: 1.6 }}>
          Powiadomienia panelu i podsumowanie miesiąca w rozmowie z Gatekeeperem — na Twoją prośbę, bez kolejki pośredniej.
        </p>
      </div>

      <WhatsAppConnectCard t={t} />
    </div>
  );
}