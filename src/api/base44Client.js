import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

//Create a client with authentication required
const client = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  requiresAuth: false,
  appBaseUrl
});

// --- Ochrona przed limitem zapytań (entity_list: 140 zapytań / 60 s na użytkownika) ---
// 1. Identyczne odczyty w krótkim oknie czasu korzystają z jednego zapytania zamiast kilku.
// 2. Odpowiedź 429 jest ponawiana po czasie wskazanym przez serwer, więc użytkownik nie widzi błędu.
const CACHE_TTL = 10000;
const MAX_RETRIES = 4;
const READ_METHODS = new Set(['list', 'filter', 'count', 'get', 'aggregate']);
const WRITE_METHODS = new Set(['create', 'bulkCreate', 'update', 'bulkUpdate', 'updateMany', 'upsert', 'delete', 'deleteMany']);

const cache = new Map();
const inflight = new Map();
const handlers = new Map();

const clone = (value) => {
  if (value === null || typeof value !== 'object') return value;
  try {
    return structuredClone(value);
  } catch {
    try { return JSON.parse(JSON.stringify(value)); } catch { return value; }
  }
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isRateLimit = (error) => error?.status === 429 || /rate limit/i.test(error?.message || '');
const retryDelay = (error) => {
  const match = /retry after (\d+(?:\.\d+)?)s/i.exec(error?.message || '');
  return match ? Math.ceil(Number(match[1]) * 1000) : 1200;
};

// 3. Bezpiecznik: nie przekraczamy limitu odczytów (140 / 60 s). Nadmiar czeka
//    w kolejce po kilka sekund, zamiast kończyć się błędem 429 u użytkownika.
const WINDOW_MS = 60000;
const MAX_READS_PER_WINDOW = 110;
const stamps = [];

const waitForSlot = async () => {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] > WINDOW_MS) stamps.shift();
    if (stamps.length < MAX_READS_PER_WINDOW) {
      stamps.push(now);
      return;
    }
    await sleep(Math.max(250, WINDOW_MS - (now - stamps[0]) + 100));
  }
};

const withRetry = async (run) => {
  let attempt = 0;
  for (;;) {
    try {
      return await run();
    } catch (error) {
      if (!isRateLimit(error) || attempt >= MAX_RETRIES) throw error;
      attempt += 1;
      await sleep(retryDelay(error) + 250 * attempt);
    }
  }
};

const invalidate = (entityName) => {
  for (const key of cache.keys()) {
    if (key.startsWith(`${entityName}.`)) cache.delete(key);
  }
};

const wrapEntity = (entityName, handler) => new Proxy(handler, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver);
    if (typeof prop !== 'string' || typeof value !== 'function') return value;

    // Po zdarzeniu realtime unieważniamy zapisane odczyty, żeby odświeżenie
    // wywołane zdarzeniem zawsze pokazywało aktualne dane.
    if (prop === 'subscribe') {
      return (callback) => value.call(target, (event) => {
        invalidate(entityName);
        if (typeof callback === 'function') callback(event);
      });
    }

    if (READ_METHODS.has(prop)) {
      return (...args) => {
        let key = null;
        try { key = `${entityName}.${prop}:${JSON.stringify(args)}`; } catch { key = null; }
        if (!key) return withRetry(async () => { await waitForSlot(); return value.apply(target, args); });

        const hit = cache.get(key);
        if (hit && Date.now() - hit.at < CACHE_TTL) return Promise.resolve(clone(hit.value));
        if (inflight.has(key)) return inflight.get(key).then(clone);

        const request = withRetry(async () => { await waitForSlot(); return value.apply(target, args); })
          .then((result) => {
            cache.set(key, { at: Date.now(), value: result });
            inflight.delete(key);
            return result;
          })
          .catch((error) => {
            inflight.delete(key);
            throw error;
          });

        inflight.set(key, request);
        return request.then(clone);
      };
    }

    if (WRITE_METHODS.has(prop)) {
      return (...args) => Promise.resolve(value.apply(target, args)).finally(() => invalidate(entityName));
    }

    return value.bind(target);
  },
});

const entities = new Proxy({}, {
  get(target, prop) {
    if (typeof prop !== 'string' || prop === 'then' || prop.startsWith('_')) return undefined;
    if (!handlers.has(prop)) handlers.set(prop, wrapEntity(prop, client.entities[prop]));
    return handlers.get(prop);
  },
});

export const base44 = new Proxy(client, {
  get(target, prop, receiver) {
    if (prop === 'entities') return entities;
    const value = Reflect.get(target, prop, receiver);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});