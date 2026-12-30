import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Wspólna lista personelu (administratorzy i artyści) dla każdego administratora.
// Odczyt i edycja roli idą przez service role, więc każdy admin widzi ten sam zestaw.

const STAFF_ROLES = ['admin', 'artist'];

const pick = (u) => ({
  id: u.id,
  email: u.email,
  full_name: u.full_name || null,
  role: u.role || null,
  display_name: u.display_name || null,
  artist_id: u.artist_id || null,
  created_date: u.created_date || null,
});

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'list';
    const sr = base44.asServiceRole;

    if (action === 'list') {
      const users = await sr.entities.User.list('-created_date', 500);
      return Response.json({ users: users.filter((u) => STAFF_ROLES.includes(u.role)).map(pick) });
    }

    if (action === 'update') {
      const id = body.id;
      if (!id) return Response.json({ error: 'Brak identyfikatora użytkownika.' }, { status: 400 });

      const changes = body.changes || {};
      const patch = {};

      if ('role' in changes) {
        if (!STAFF_ROLES.includes(changes.role)) {
          return Response.json({ error: 'Dozwolone role: administrator i artysta.' }, { status: 400 });
        }
        if (id === user.id && changes.role !== 'admin') {
          return Response.json({ error: 'Nie możesz odebrać sobie roli administratora.' }, { status: 400 });
        }
        patch.role = changes.role;
      }
      if ('display_name' in changes) patch.display_name = changes.display_name || null;
      if ('artist_id' in changes) patch.artist_id = changes.artist_id || null;

      if (Object.keys(patch).length === 0) {
        return Response.json({ error: 'Brak zmian do zapisania.' }, { status: 400 });
      }

      const updated = await sr.entities.User.update(id, patch);
      return Response.json({ user: pick(updated) });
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