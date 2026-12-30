import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Podsumowanie miesiąca studia — dla Gatekeepera na WhatsAppie i panelu Statystyki.
// Bez kolejki powiadomień: powiadomienia panelu agent czyta na żywo z encji Notification.

const APP_URL = 'https://romanstattoo.base44.app';
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const money = (n) => `${r2(n).toFixed(2).replace('.', ',')} PLN`;
const pad = (n) => String(n).padStart(2, '0');

// Zakres dni miesiąca 'YYYY-MM'.
function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${pad(last)}` };
}

function previousMonth() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
}

const absolute = (path) => {
  const clean = String(path || '').trim();
  if (!clean) return APP_URL;
  if (clean.startsWith('http')) return clean;
  return `${APP_URL}${clean.startsWith('/') ? '' : '/'}${clean}`;
};

async function adminEmails(sr) {
  try {
    const users = await sr.entities.User.list('-created_date', 500);
    const emails = users.filter((u) => u.role === 'admin' && u.email).map((u) => String(u.email).toLowerCase());
    return emails.length ? emails : ['tattoo.wolsztyn@gmail.com'];
  } catch (e) {
    return ['tattoo.wolsztyn@gmail.com'];
  }
}

async function buildMonthlyReport(sr, month) {
  const { start, end } = monthRange(month);

  const [bookings, orders, eventBookings, events, artists, vouchers] = await Promise.all([
    sr.entities.Booking.filter({ session_date: { $gte: start, $lte: end } }, '-session_date', 500),
    sr.entities.ShopOrder.filter({ created_date: { $gte: `${start}T00:00:00`, $lte: `${end}T23:59:59` } }, '-created_date', 300),
    sr.entities.EventBooking.filter({ session_date: { $gte: start, $lte: end } }, '-created_date', 500),
    sr.entities.Event.list('order', 200),
    sr.entities.Artist.list(),
    sr.entities.Promotion.filter({ type: 'voucher', created_date: { $gte: `${start}T00:00:00`, $lte: `${end}T23:59:59` } }, '-created_date', 500),
  ]);

  const amountOf = (b) => {
    const final = Number(b.final_amount);
    if (b.is_settled && Number.isFinite(final)) return final;
    return Number(b.estimated_price) || 0;
  };
  const serviceRevenue = (b) => Math.max(0, amountOf(b) - (Number(b.products_total) || 0));

  const cuts = {};
  artists.forEach((a) => { cuts[a.id] = a.artist_cut_percent != null ? Number(a.artist_cut_percent) : 60; });
  const artistNames = {};
  artists.forEach((a) => { artistNames[a.id] = a.name; });

  const completed = bookings.filter((b) => b.status === 'completed');
  const cancelled = bookings.filter((b) => b.status === 'cancelled');
  const noShows = bookings.filter((b) => b.no_show);

  const services = completed.reduce((s, b) => s + serviceRevenue(b), 0);
  const payout = completed.reduce((s, b) => {
    const cut = cuts[b.artist_id] != null ? cuts[b.artist_id] : 60;
    return s + Math.round(serviceRevenue(b) * cut / 100);
  }, 0);
  const sessionProducts = completed.reduce((s, b) => s + (Number(b.products_total) || 0), 0);

  const perArtist = {};
  completed.forEach((b) => {
    const key = b.artist_id || b.artist_name || 'brak';
    if (!perArtist[key]) {
      perArtist[key] = { name: b.artist_name || artistNames[b.artist_id] || 'Bez artysty', sessions: 0, revenue: 0 };
    }
    perArtist[key].sessions += 1;
    perArtist[key].revenue += serviceRevenue(b);
  });
  const artistRows = Object.values(perArtist).sort((a, b) => b.revenue - a.revenue);

  const onlineOrders = orders.filter((o) => o.status !== 'cancelled');
  const onlineRevenue = onlineOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);

  const priceOf = {};
  events.forEach((e) => { priceOf[e.id] = Number(e.price) || 0; });
  const confirmed = eventBookings.filter((b) => b.status === 'confirmed');
  const participants = confirmed.reduce((s, b) => s + (Number(b.participants) || 1), 0);
  const eventsRevenue = confirmed.reduce((s, b) => s + (priceOf[b.event_id] || 0) * (Number(b.participants) || 1), 0);

  const payments = { cash: 0, card: 0, voucher: 0 };
  completed.forEach((b) => {
    (b.payment_breakdown || []).forEach((p) => {
      if (payments[p.method] != null) payments[p.method] += Number(p.amount) || 0;
    });
  });

  const totalRevenue = services + onlineRevenue + sessionProducts + eventsRevenue;
  const totalProfit = (services - payout) + sessionProducts + eventsRevenue;

  // Vouchery: sprzedane w miesiącu to wpływ gotówki, a użyte w sesjach to już
  // zapłacona wcześniej kwota — nie wliczamy jej drugi raz do przychodu miesiąca.
  const vouchersUsed = payments.voucher;
  const vouchersSold = vouchers.reduce((s, v) => s + (Number(v.original_value ?? v.value) || 0), 0);
  const revenueExVouchers = totalRevenue - vouchersUsed;

  const lines = [];
  lines.push(`Podsumowanie — ${monthLabel(month)}`);
  lines.push('');
  lines.push('SESJE');
  lines.push(`- Wykonane sesje: ${completed.length}`);
  lines.push(`- Przychód z usług: ${money(services)}`);
  lines.push(`- Wypłaty artystów: ${money(payout)}`);
  lines.push(`- Dochód studia z usług: ${money(services - payout)}`);
  if (completed.length) lines.push(`- Średnia wartość sesji: ${money(services / completed.length)}`);
  lines.push(`- Odwołane sesje: ${cancelled.length}`);
  lines.push(`- Nieobecności (no-show): ${noShows.length}`);

  lines.push('');
  lines.push('ARTYŚCI');
  if (artistRows.length === 0) {
    lines.push('- Brak wykonanych sesji w tym miesiącu.');
  } else {
    artistRows.forEach((row) => {
      lines.push(`- ${row.name}: ${row.sessions} sesji, ${money(row.revenue)}`);
    });
  }

  lines.push('');
  lines.push('SKLEP');
  lines.push(`- Zamówienia online: ${onlineOrders.length} na ${money(onlineRevenue)}`);
  lines.push(`- Produkty sprzedane w sesjach: ${money(sessionProducts)}`);
  lines.push(`- Sprzedaż łącznie: ${money(onlineRevenue + sessionProducts)}`);

  lines.push('');
  lines.push('OFERTY');
  lines.push(`- Potwierdzone miejsca: ${participants}`);
  lines.push(`- Przychód z ofert: ${money(eventsRevenue)}`);

  lines.push('');
  lines.push('PŁATNOŚCI (sesje rozliczone)');
  lines.push(`- Gotówka: ${money(payments.cash)}`);
  lines.push(`- Karta: ${money(payments.card)}`);
  lines.push(`- Voucher: ${money(payments.voucher)}`);

  lines.push('');
  lines.push('VOUCHERY');
  lines.push(`- Sprzedane w miesiącu: ${vouchers.length} na ${money(vouchersSold)} (wpływ gotówki)`);
  lines.push(`- Użyte w sesjach: ${money(vouchersUsed)} (nie wliczone do przychodu)`);

  lines.push('');
  lines.push('RAZEM');
  lines.push(`- Przychód (bez voucherów): ${money(revenueExVouchers)}`);
  lines.push(`- Vouchery użyte w sesjach: ${money(vouchersUsed)}`);
  lines.push(`- Vouchery sprzedane: ${money(vouchersSold)}`);
  lines.push(`- Dochód: ${money(totalProfit)}`);
  lines.push('');
  lines.push(`Szczegóły: ${APP_URL}/dashboard/stats`);

  return {
    month,
    label: monthLabel(month),
    stats: {
      sessions: completed.length,
      services: r2(services),
      payout: r2(payout),
      cancelled: cancelled.length,
      no_shows: noShows.length,
      orders: onlineOrders.length,
      online_revenue: r2(onlineRevenue),
      session_products: r2(sessionProducts),
      participants,
      events_revenue: r2(eventsRevenue),
      total_revenue: r2(totalRevenue),
      revenue_ex_vouchers: r2(revenueExVouchers),
      vouchers_used: r2(vouchersUsed),
      vouchers_sold: r2(vouchersSold),
      vouchers_sold_count: vouchers.length,
      total_profit: r2(totalProfit),
      artists: artistRows.map((row) => ({ name: row.name, sessions: row.sessions, revenue: r2(row.revenue) })),
    },
    text: lines.join('\n'),
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const sr = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));
    const action = body.action || 'report_monthly';

    // Powiadomienia panelu czytane na żywo z encji Notification — bez kolejki i bez zapisu.
    if (action === 'pull') {
      const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 50);
      const admins = await adminEmails(sr);
      const rows = await sr.entities.Notification.filter({ is_read: false }, '-created_date', 100);
      const mine = rows.filter((r) => admins.includes(String(r.target_email || '').toLowerCase())).slice(0, limit);
      if (mine.length === 0) return Response.json({ count: 0, items: [], text: 'Brak nowych powiadomień.' });

      const items = mine.map((row) => ({
        id: row.id,
        category: row.category || '',
        title: row.title,
        message: row.message || '',
        link: absolute(row.link_path || '/dashboard/notifications'),
        created_date: row.created_date,
      }));
      const text = items.map((item) => `- ${item.title}: ${item.message} — ${item.link}`).join('  ');
      return Response.json({ count: items.length, items, text });
    }

    if (action === 'report_monthly') {
      const month = /^\d{4}-\d{2}$/.test(String(body.month || '')) ? body.month : previousMonth();
      return Response.json(await buildMonthlyReport(sr, month));
    }

    return Response.json({
      error: `Nieznana akcja: ${action}. Dostępne są 'pull' (nieprzeczytane powiadomienia panelu) i 'report_monthly' (podsumowanie miesiąca).`,
    }, { status: 400 });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}