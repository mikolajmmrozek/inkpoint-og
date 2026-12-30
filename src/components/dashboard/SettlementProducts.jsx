import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Plus, Search, Trash2, Tag, X, ScanLine } from 'lucide-react';
import { money, unitPrice, multipacksOf, packPrice, packUnits, priceRange } from '@/lib/shop';
import { r2, afterDiscount, discountOf } from '@/lib/settlement';
import { normalizeSku } from '@/lib/sku';
import BarcodeScanner from '@/components/shop/BarcodeScanner';
import QtyStepper from '@/components/dashboard/QtyStepper';

const input = {
  background: 'transparent',
  border: 'none',
  borderBottom: '0.5px solid #262626',
  padding: '6px 0',
  fontSize: '13px',
  outline: 'none',
  fontFamily: 'var(--font-body)',
};
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

const chip = (active, t) => ({
  border: `0.5px solid ${active ? 'var(--brand)' : t.border}`,
  color: active ? 'var(--brand)' : t.muted,
  background: active ? 'rgb(var(--brand-rgb) /0.08)' : 'transparent',
  fontFamily: 'var(--font-mono)', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase',
  padding: '5px 10px', cursor: 'pointer', borderRadius: 'var(--radius)',
});

const DiscountPanel = ({ item, onChange, t }) => {
  const type = item.discount_type === 'percent' ? 'percent' : item.discount_type === 'amount' ? 'amount' : 'none';
  const setType = (next) => onChange({ discount_type: next, discount_value: next === 'none' ? 0 : (item.discount_value || 0) });
  return (
    <div className="mt-2 pt-2" style={{ borderTop: `0.5px solid ${t.border}` }}>
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setType('amount')} style={chip(type === 'amount', t)}>Kwota</button>
        <button onClick={() => setType('percent')} style={chip(type === 'percent', t)}>Procent</button>
        {type !== 'none' && (
          <>
            <input
              type="number"
              min="0"
              step="0.01"
              value={item.discount_value ?? 0}
              onChange={(e) => onChange({ discount_value: Math.max(0, num(e.target.value)) })}
              style={{ ...input, color: 'var(--brand)', borderBottomColor: t.border, width: '80px', textAlign: 'right' }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.muted }}>{type === 'percent' ? '%' : 'PLN'}</span>
          </>
        )}
        <button onClick={() => setType('none')} style={chip(type === 'none', t)} title="Bez rabatu">
          <X size={9} style={{ display: 'inline', verticalAlign: 'middle' }} /> Brak
        </button>
      </div>
      {type !== 'none' && (
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.06em', marginTop: '5px' }}>
          Rabat {money(discountOf(item.unit_price, type, item.discount_value))} od sztuki
        </p>
      )}
    </div>
  );
};

export default function SettlementProducts({ value = [], onChange, t }) {
  const [products, setProducts] = useState([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('name');
  const [discountFor, setDiscountFor] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  useEffect(() => {
    // Wszystkie produkty — także ukryte w sklepie. Sprzedaż prowadzi personel studia,
    // więc ukryty produkt ze stanem magazynowym też można sprzedać.
    base44.entities.ShopProduct.filter({}, 'order', 300)
      .then(setProducts)
      .catch(() => setProducts([]));
  }, []);

  // Produkt ukryty w sklepie jest do sprzedaży tylko wtedy, gdy ma stan magazynowy.
  const hasStock = (p) => !!p.unlimited_stock
    || (p.variants || []).some((v) => Number(v.stock || 0) > 0)
    || Number(p.stock || 0) > 0;
  const sellable = products.filter((p) => p.is_active !== false || hasStock(p));

  const categories = [...new Set(sellable.map((p) => (p.category_name || '').trim()).filter(Boolean))];

  // Cena sztuki jak w sklepie: zniżka sklepowa produktu, a przy większej liczbie sztuk
  // także cena wielosztuku (gdy liczba sztuk jest jego wielokrotnością).
  const unitFor = (product, variantKey, qty) => {
    const variant = (product.variants || []).find((v) => v.key === variantKey) || null;
    const base = r2(unitPrice(product, variant));
    let unit = base;
    multipacksOf(product, variant).forEach((pack) => {
      const units = packUnits(pack);
      if (qty >= units && qty % units === 0) unit = Math.min(unit, r2(packPrice(base, pack) / units));
    });
    return unit;
  };

  const add = (product, variantKey) => {
    const variants = product.variants || [];
    const variant = variantKey
      ? variants.find((v) => v.key === variantKey) || null
      : variants.find((v) => v.is_active !== false) || null;
    const price = unitFor(product, variant?.key || '', 1);
    onChange([...value, {
      product_id: product.id,
      name: product.name,
      category_id: product.category_id || '',
      variant_key: variant?.key || '',
      variant_label: variant ? (variant.options || []).map((o) => o.value).join(' / ') : '',
      qty: 1,
      unit_price: price,
      price,
      discount_type: 'none',
      discount_value: 0,
    }]);
    setQuery('');
    setOpen(false);
  };

  const update = (index, patch) => onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const applyDiscount = (index, patch) => {
    const item = value[index];
    const next = { ...item, ...patch };
    const price = afterDiscount(next.unit_price, next.discount_type, next.discount_value);
    update(index, { ...patch, price });
  };

  const setVariant = (index, product, variantKey) => {
    const variant = (product.variants || []).find((v) => v.key === variantKey);
    const item = value[index];
    const unit = unitFor(product, variantKey, Number(item.qty) || 1);
    update(index, {
      variant_key: variantKey,
      variant_label: variant ? (variant.options || []).map((o) => o.value).join(' / ') : '',
      unit_price: unit,
      price: afterDiscount(unit, item.discount_type, item.discount_value),
    });
  };

  // Zmiana liczby sztuk przelicza cenę sztuki (promocja sklepowa i wielosztuki).
  const setQty = (index, qty) => {
    const item = value[index];
    const next = Math.max(1, Math.round(num(qty)));
    const product = products.find((p) => p.id === item.product_id);
    if (!product) { update(index, { qty: next }); return; }
    const unit = unitFor(product, item.variant_key, next);
    update(index, { qty: next, unit_price: unit, price: afterDiscount(unit, item.discount_type, item.discount_value) });
  };

  // Zeskanowany kod = SKU produktu albo SKU wariantu — od razu dodajemy pozycję.
  const handleScan = (raw) => {
    setScanning(false);
    const code = normalizeSku(raw);
    if (!code) return;
    const product = sellable.find((p) => normalizeSku(p.sku) === code || (p.variants || []).some((v) => normalizeSku(v.sku) === code));
    if (!product) { setScanError(`Nie znaleziono produktu o SKU ${code}`); return; }
    const variant = (product.variants || []).find((v) => normalizeSku(v.sku) === code);
    setScanError('');
    add(product, variant?.key);
  };

  const q = query.trim().toLowerCase();
  const sorters = {
    name: (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pl'),
    price: (a, b) => priceRange(a).min - priceRange(b).min,
  };
  // Cała lista produktów (bez wpisywania szukania) — filtr kategorii i sortowanie.
  const matches = sellable
    .filter((p) => !category || (p.category_name || '') === category)
    .filter((p) => !q
      || p.name.toLowerCase().includes(q)
      || String(p.sku || '').includes(q)
      || (p.variants || []).some((v) => String(v.sku || '').includes(q)))
    .sort(sorters[sort] || sorters.name);

  const total = value.reduce((s, item) => s + r2(item.price) * num(item.qty), 0);
  const baseTotal = value.reduce((s, item) => s + r2(item.unit_price) * num(item.qty), 0);
  const saved = Math.max(0, r2(baseTotal - total));

  return (
    <div>
      <div className="flex items-stretch gap-2">
        <button
          onClick={() => setOpen(!open)}
          className="flex-1 flex items-center justify-center gap-2"
          style={{ padding: '11px', border: `0.5px solid ${open ? 'var(--brand)' : t.border}`, background: 'transparent', color: open ? 'var(--brand)' : t.text, cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', borderRadius: 'var(--radius)' }}
        >
          {open ? <X size={12} /> : <Plus size={12} />} DODAJ PRODUKT
        </button>
        <button
          onClick={() => { setScanError(''); setScanning(true); }}
          title="Skanuj kod kreskowy (SKU)"
          style={{ padding: '11px 14px', border: `0.5px solid ${t.border}`, background: 'transparent', color: 'var(--brand)', cursor: 'pointer', borderRadius: 'var(--radius)', display: 'flex', alignItems: 'center' }}
        >
          <ScanLine size={14} />
        </button>
      </div>

      {scanError && (
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: '#ef4444', letterSpacing: '0.05em', marginTop: '6px' }}>{scanError}</p>
      )}

      {scanning && (
        <BarcodeScanner t={t} onDetected={handleScan} onClose={() => setScanning(false)} />
      )}

      {open && (
        <div className="mt-3">
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2 mb-3">
              <button onClick={() => setCategory('')} style={chip(!category, t)}>Wszystkie</button>
              {categories.map((c) => (
                <button key={c} onClick={() => setCategory(category === c ? '' : c)} style={chip(category === c, t)}>{c}</button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Sortuj</span>
            <button onClick={() => setSort('name')} style={chip(sort === 'name', t)}>A–Z</button>
            <button onClick={() => setSort('price')} style={chip(sort === 'price', t)}>Cena</button>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, marginLeft: 'auto' }}>{matches.length} poz.</span>
          </div>
          <div className="flex items-center gap-2 mb-3" style={{ border: `0.5px solid ${t.border}`, padding: '7px 11px', borderRadius: 'var(--radius)' }}>
            <Search size={12} color={t.muted} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj po nazwie lub SKU..."
              style={{ ...input, color: t.text, flex: 1, borderBottom: 'none' }}
            />
          </div>
          {matches.length > 0 ? (
            <div style={{ border: `0.5px solid ${t.border}`, marginBottom: '12px', borderRadius: 'var(--radius)', maxHeight: '300px', overflowY: 'auto', overflowX: 'hidden' }}>
              {matches.map((p) => (
                <button
                  key={p.id}
                  onClick={() => add(p)}
                  className="w-full flex items-center justify-between px-3 py-2"
                  style={{ background: 'none', border: 'none', borderBottom: `0.5px solid ${t.border}`, cursor: 'pointer', textAlign: 'left' }}
                >
                  <span style={{ fontSize: '12px', color: t.text }}>
                    {p.name}
                    {p.sku ? <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, marginLeft: '6px' }}>{p.sku}</span> : null}
                    {p.is_active === false && (
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', marginLeft: '6px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>ukryty</span>
                    )}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: t.muted, whiteSpace: 'nowrap', marginLeft: '8px' }}>{money(priceRange(p).min)} · stan {p.unlimited_stock ? '∞' : ((p.variants || []).length ? (p.variants || []).reduce((s, v) => s + (Number(v.stock) || 0), 0) : (p.stock ?? 0))}</span>
                </button>
              ))}
            </div>
          ) : (
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: t.muted, letterSpacing: '0.06em', marginBottom: '12px' }}>
              Brak produktów w tej kategorii.
            </p>
          )}
        </div>
      )}

      {value.length > 0 && (
        <div className="mt-3" style={{ border: `0.5px solid ${t.border}`, borderRadius: 'var(--radius)' }}>
          {value.map((item, i) => {
            const product = products.find((p) => p.id === item.product_id);
            const variants = (product?.variants || []).filter((v) => v.is_active !== false);
            const discounted = r2(item.price) < r2(item.unit_price);
            const showDiscount = discountFor === i;
            return (
              <div key={`${item.product_id}-${i}`} className="px-3 py-2" style={{ borderBottom: `0.5px solid ${t.border}` }}>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p style={{ fontSize: '12px', color: t.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</p>
                    <p style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, marginTop: '2px' }}>
                      {discounted && <span style={{ textDecoration: 'line-through', marginRight: '5px' }}>{money(item.unit_price)}</span>}
                      <span style={{ color: discounted ? '#16a34a' : t.muted }}>{money(item.price)}</span>/szt.
                      {item.variant_label ? ` · ${item.variant_label}` : ''}
                    </p>
                  </div>
                  <QtyStepper
                    qty={item.qty}
                    t={t}
                    onChange={(q) => setQty(i, q)}
                    onRemove={() => onChange(value.filter((_, idx) => idx !== i))}
                  />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: '#16a34a', minWidth: '68px', textAlign: 'right' }}>{money(r2(item.price) * num(item.qty))}</span>
                  <button onClick={() => setDiscountFor(showDiscount ? null : i)} title="Rabat na tę pozycję" style={{ background: 'none', border: 'none', cursor: 'pointer', color: showDiscount || discounted ? 'var(--brand)' : t.muted, padding: '3px' }}>
                    <Tag size={12} />
                  </button>
                  <button onClick={() => onChange(value.filter((_, idx) => idx !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: t.muted, padding: '3px' }}>
                    <Trash2 size={12} />
                  </button>
                </div>
                {variants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {variants.map((v) => (
                      <button
                        key={v.key}
                        onClick={() => setVariant(i, product, v.key)}
                        title="Wybierz wariant"
                        style={{ ...chip(item.variant_key === v.key, t), padding: '4px 8px', fontSize: '9px' }}
                      >
                        {(v.options || []).map((o) => o.value).join(' / ')} · {money(v.price)}
                      </button>
                    ))}
                  </div>
                )}
                {showDiscount && <DiscountPanel item={item} onChange={(patch) => applyDiscount(i, patch)} t={t} />}
              </div>
            );
          })}
          {saved > 0 && (
            <div className="flex items-center justify-between px-3 py-2" style={{ borderBottom: `0.5px solid ${t.border}` }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: 'var(--brand)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Rabat na produktach</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--brand)', fontWeight: 600 }}>−{money(saved)}</span>
            </div>
          )}
          <div className="flex items-center justify-between px-3 py-2">
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '8px', color: t.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Produkty razem</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: t.text, fontWeight: 600 }}>{money(total)}</span>
          </div>
        </div>
      )}
    </div>
  );
}