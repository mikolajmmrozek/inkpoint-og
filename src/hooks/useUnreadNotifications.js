import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Jeden wspólny licznik nieprzeczytanych powiadomień: jedno zapytanie i jedna
// subskrypcja dla wszystkich elementów panelu (menu, dzwonek, dolna nawigacja).
const stores = new Map();

const createStore = (email) => {
  const store = {
    email,
    count: 0,
    listeners: new Set(),
    unsubscribe: null,
    timer: null,
    debounce: null,
    loading: false,
  };
  stores.set(email, store);
  return store;
};

const fetchCount = async (store) => {
  if (store.loading) return;
  store.loading = true;
  try {
    const list = await base44.entities.Notification.filter({ target_email: store.email }, '-created_date', 100);
    const next = list.filter((n) => !n.is_read).length;
    store.count = next;
    store.listeners.forEach((fn) => fn(next));
  } catch (e) {
    // Licznik zostaje na poprzedniej wartości.
  } finally {
    store.loading = false;
  }
};

const start = (store) => {
  if (store.unsubscribe) return;
  fetchCount(store);
  store.unsubscribe = base44.entities.Notification.subscribe(() => {
    if (store.debounce) clearTimeout(store.debounce);
    store.debounce = setTimeout(() => {
      store.debounce = null;
      fetchCount(store);
    }, 1000);
  });
  store.timer = setInterval(() => fetchCount(store), 120000);
};

const stop = (store) => {
  if (typeof store.unsubscribe === 'function') store.unsubscribe();
  if (store.timer) clearInterval(store.timer);
  if (store.debounce) clearTimeout(store.debounce);
  store.unsubscribe = null;
  store.timer = null;
  store.debounce = null;
};

export default function useUnreadNotifications(email) {
  const [count, setCount] = useState(() => (email ? stores.get(email)?.count || 0 : 0));

  useEffect(() => {
    if (!email) {
      setCount(0);
      return;
    }
    const store = stores.get(email) || createStore(email);
    const listener = (value) => setCount(value);
    store.listeners.add(listener);
    setCount(store.count);
    start(store);
    return () => {
      store.listeners.delete(listener);
      if (store.listeners.size === 0) stop(store);
    };
  }, [email]);

  return count;
}