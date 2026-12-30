import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import useSiteContent from '@/hooks/useSiteContent';

// Sekcje panelu klienta (sklep, oferty) pokazujemy tylko wtedy, gdy studio je
// faktycznie prowadzi — czyli są widoczne na stronie i mają coś do zaoferowania —
// albo gdy klient ma tam własną historię (zamówienie, zapis na ofertę).
export default function useClientSections(userEmail) {
  const { content } = useSiteContent();
  const [state, setState] = useState({ orders: false, eventBookings: false, products: false, sessions: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    Promise.all([
      userEmail ? base44.entities.ShopOrder.filter({ user_email: userEmail }, { limit: 1 }).catch(() => null) : null,
      userEmail ? base44.entities.EventBooking.filter({ user_email: userEmail }, { limit: 1 }).catch(() => null) : null,
      base44.entities.ShopProduct.count({ is_active: true }).catch(() => 0),
      base44.entities.EventSession.filter({ status: 'scheduled', date: { $gte: today } }, { limit: 1 }).catch(() => null),
    ])
      .then(([orders, eventBookings, products, sessions]) => {
        setState({
          orders: (orders?.items?.length || 0) > 0,
          eventBookings: (eventBookings?.items?.length || 0) > 0,
          products: Number(products) > 0,
          sessions: (sessions?.items?.length || 0) > 0,
        });
      })
      .finally(() => setLoading(false));
  }, [userEmail]);

  return {
    loading,
    shop: state.orders || (content.show_shop !== false && state.products),
    events: state.eventBookings || (content.show_events !== false && state.sessions),
  };
}