import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Regulamin studia — stały dokument w kodzie (klucz 'default').
// Można go edytować, zmienić nazwę lub wyłączyć, ale nie usunąć.
export default function TermsAndConditions() {
  const [terms, setTerms] = useState(null);
  const [loading, setLoading] = useState(true);

  const urlParams = new URLSearchParams(window.location.search);
  const lang = urlParams.get('lang') || 'pl';

  useEffect(() => {
    const load = async () => {
      try {
        const results = await base44.entities.TermsAndConditions.filter({ key: 'default' });
        const doc = results[0];
        if (!doc) { setLoading(false); return; }

        if (lang && lang !== 'pl' && doc.translations?.[lang]) {
          setTerms({ title: doc.translations[lang].title, content: doc.translations[lang].content, is_enabled: doc.is_enabled });
        } else if (lang && lang !== 'pl') {
          // Fetch translation via backend function
          const res = await base44.functions.invoke('translateDocument', {
            entity_type: 'TermsAndConditions',
            entity_id: doc.id,
            target_lang: lang
          });
          if (res.data?.title) {
            setTerms({ title: res.data.title, content: res.data.content, is_enabled: doc.is_enabled });
          } else {
            setTerms({ title: doc.title, content: doc.content, is_enabled: doc.is_enabled });
          }
        } else {
          setTerms({ title: doc.title, content: doc.content, is_enabled: doc.is_enabled });
        }
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    };
    load();
  }, [lang]);

  const disabled = terms?.is_enabled === false;

  return (
    <div data-radius-scope style={{ minHeight: '100vh', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))', padding: '60px 24px' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        {loading ? (
          <div style={{ textAlign: 'center', color: 'rgb(var(--foreground-rgb) / 0.4)', fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.1em' }}>
            ŁADOWANIE...
          </div>
        ) : !terms ? (
          <div style={{ textAlign: 'center', color: 'rgb(var(--foreground-rgb) / 0.4)', fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.1em' }}>
            Brak regulaminu.
          </div>
        ) : disabled ? (
          <div style={{ textAlign: 'center', padding: '32px 24px', border: '0.5px solid hsl(var(--border))' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', letterSpacing: '0.04em', marginBottom: '10px' }}>
              Dokument chwilowo niedostępny
            </p>
            <p style={{ color: 'rgb(var(--foreground-rgb) / 0.6)', fontFamily: 'var(--font-mono)', fontSize: '11px', lineHeight: 1.7, letterSpacing: '0.04em' }}>
              Regulamin jest w tej chwili wyłączony. Wróć do nas wkrótce lub napisz do studia.
            </p>
          </div>
        ) : (
          <>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '48px', marginBottom: '32px', color: 'hsl(var(--foreground))' }}>
              {terms.title}
            </h1>
            <div
              style={{ lineHeight: 1.8, fontSize: '15px', color: 'rgb(var(--foreground-rgb) / 0.85)' }}
              dangerouslySetInnerHTML={{ __html: terms.content }}
            />
          </>
        )}
        <div style={{ marginTop: '48px', paddingTop: '24px', borderTop: '0.5px solid hsl(var(--border))' }}>
          <a href="/" style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--brand)', letterSpacing: '0.1em', textTransform: 'uppercase', textDecoration: 'none' }}>
            ← Powrót
          </a>
        </div>
      </div>
    </div>
  );
}