import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

// Liczba sztuk pozycji sprzedaży: minus / plus oraz wpisanie ręczne.
// 0 albo minus przy 1 szt. usuwa pozycję.
const btn = (t) => ({
  width: '22px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'transparent', border: 'none', color: t.muted, cursor: 'pointer', padding: 0,
});

export default function QtyStepper({ qty, onChange, onRemove, t, max = 99 }) {
  const [draft, setDraft] = useState(null);

  const step = (delta) => {
    const next = (Number(qty) || 0) + delta;
    if (next < 1) { onRemove(); return; }
    onChange(Math.min(max, next));
  };

  const commit = () => {
    if (draft === null) return;
    const raw = draft.trim();
    setDraft(null);
    if (raw === '') return; // puste pole = zostaw poprzednią liczbę
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n) || n < 1) { onRemove(); return; }
    onChange(Math.min(max, n));
  };

  return (
    <div className="flex items-center" style={{ border: `0.5px solid ${t.border}`, borderRadius: 'var(--radius)' }}>
      <button onClick={() => step(-1)} title="Mniej" aria-label="Mniej" style={btn(t)}>
        <Minus size={11} />
      </button>
      <input
        inputMode="numeric"
        value={draft ?? qty}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        style={{
          width: '30px', background: 'transparent', border: 'none', textAlign: 'center',
          fontFamily: 'var(--font-mono)', fontSize: '11px', color: t.text, outline: 'none', padding: '4px 0',
        }}
      />
      <button onClick={() => step(1)} title="Więcej" aria-label="Więcej" style={btn(t)}>
        <Plus size={11} />
      </button>
    </div>
  );
}