import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Kanał WhatsApp administratora: kolejka powiadomień panelowych z linkami do akcji
// oraz miesięczne podsumowanie studia. Wiadomości przekazuje Gatekeeper w rozmowie na WhatsApp.

const APP_URL = 'https://romanstattoo.base44.app';
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const money = (n) => `${r2(n).toFixed(2).replace('.', ',')} PLN`;
const dayOf = (v) => String(v || '').slice(0, 10);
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

async function exists(sr, dedupeKey) {
  if (!dedupeKey) return false;
  const rows = await sr.entities.WhatsAppFeed.filter({ dedupe_key: dedupeKey }, '-created_date', 1);
  return rows.length > 0;
}

// --- Zdarzenia panelowe -------------------------------------------------------

async function queueFromNotification(sr, notificationId) {
  const notification = await sr.entities.Notification.get(notificationId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  if (!notification) return { queued: false, reason: 'notification_not_found' };

  const admins = await adminEmails(sr);
  if (!admins.includes(String(notification.target_email || '').toLowerCase())) {
    return { queued: false, reason: 'not_admin_recipient' };
  }

  const key = `notification:${notification.id}`;
  if (await exists(sr, key)) return { queued: false, reason: 'duplicate' };

  await sr.entities.WhatsAppFeed.create({
    kind: 'notification',
    category: notification.category || 'system',
    title: notification.title || 'Powiadomienie',
    message: notification.message || '',
    link_path: notification.link_path || '/dashboard/notifications',
    status: 'pending',
    dedupe_key: key,
    notification_id: notification.id,
    booking_id: notification.booking_id || '',
  });
  return { queued: true, title: notification.title };
}

async function queueFromClient(sr, clientId) {
  const client = await sr.entities.Client.get(clientId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  if (!client) return { queued: false, reason: 'client_not_found' };

  const key = `client:${client.id}`;
  if (await exists(sr, key)) return { queued: false, reason: 'duplicate' };

  const name = client.name || `${client.first_name || ''} ${client.last_name || ''}`.trim() || 'Nowy klient';
  const source = { qr_form: 'formularz QR', booking: 'rezerwacja online', dashboard: 'panel', panel: 'konto klienta' }[client.source] || 'panel';

  await sr.entities.WhatsAppFeed.create({
    kind: 'notification',
    category: 'client',
    title: 'Nowy klient',
    message: `${name} — ${source}`,
    link_path: '/dashboard/clients',
    status: 'pending',
    dedupe_key: key,
  });
  return { queued: true, title: 'Nowy klient' };
}

// --- Miesięczne podsumowanie -------------------------------------------------

async function buildMonthlyReport(sr, month) {
  const { start, end } = monthRange(month);

  const [bookings, orders, eventBookings, events, artists] = await Promise.all([
    sr.entities.Booking.filter({ session_date: { $gte: start, $lte: end } }, '-session_date', 500),
    sr.entities.ShopOrder.filter({ created_date: { $gte: `${start}T00:00:00`, $lte: `${end}T23:59:59` } }, '-created_date', 300),
    sr.entities.EventBooking.filter({ session_date: { $gte: start, $lte: end } }, '-created_date', 500),
    sr.entities.Event.list('order', 200),
    sr.entities.Artist.list(),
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
  lines.push('RAZEM');
  lines.push(`- Przychód: ${money(totalRevenue)}`);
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
      total_profit: r2(totalProfit),
      artists: artistRows.map((row) => ({ name: row.name, sessions: row.sessions, revenue: r2(row.revenue) })),
    },
    text: lines.join('\n'),
  };
}

// --- Handler -----------------------------------------------------------------

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const sr = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));
    const action = body.action || 'pull';

    if (action === 'queue') {
      if (body.notification_id) return Response.json(await queueFromNotification(sr, body.notification_id));
      if (body.client_id) return Response.json(await queueFromClient(sr, body.client_id));
      return Response.json({ error: 'Brak notification_id lub client_id' }, { status: 400 });
    }

    if (action === 'pull') {
      const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 50);
      const rows = await sr.entities.WhatsAppFeed.filter({ status: 'pending' }, 'created_date', limit);
      if (rows.length === 0) return Response.json({ count: 0, items: [], text: 'Brak nowych powiadomień.' });

      const items = rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        category: row.category || '',
        title: row.title,
        message: row.message || '',
        link: absolute(row.link_path),
        created_date: row.created_date,
      }));

      await sr.entities.WhatsAppFeed.bulkUpdate(rows.map((row) => ({
        id: row.id,
        status: 'delivered',
        delivered_at: new Date().toISOString(),
      })));

      const text = items.map((item) => `- ${item.title}: ${item.message}\n  ${item.link}`).join('\n');
      return Response.json({ count: items.length, items, text });
    }

    if (action === 'report_monthly') {
      const month = /^\d{4}-\d{2}$/.test(String(body.month || '')) ? body.month : previousMonth();
      const report = await buildMonthlyReport(sr, month);

      const key = `report:${month}`;
      if (!(await exists(sr, key))) {
        await sr.entities.WhatsAppFeed.create({
          kind: 'report',
          category: 'report',
          title: `Podsumowanie ${report.label}`,
          message: `Sesje: ${report.stats.sessions}, przychód: ${money(report.stats.total_revenue)}, odwołane: ${report.stats.cancelled}`,
          link_path: '/dashboard/stats',
          status: 'pending',
          dedupe_key: key,
          report_month: month,
        });
      }
      return Response.json(report);
    }

    if (action === 'overview') {
      const [pending, latest] = await Promise.all([
        sr.entities.WhatsAppFeed.count({ status: 'pending' }),
        sr.entities.WhatsAppFeed.list('-created_date', 30),
      ]);
      return Response.json({ pending, items: latest });
    }

    return Response.json({ error: `Nieznana akcja: ${action}` }, { status: 400 });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}