import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { appParams } from '@/lib/app-params';

const PANEL_FOR_ROLE = { admin: '/dashboard', artist: '/artist', user: '/panel' };
const PANEL_ROOTS = ['/dashboard', '/artist', '/panel'];

export const panelForRole = (role) => PANEL_FOR_ROLE[role] || '/panel';

const isInside = (pathname, root) => pathname === root || pathname.startsWith(`${root}/`);

// Jeden wspólny pilnowacz routingu: po zalogowaniu i przy wejściu do panelu
// użytkownik trafia do panelu właściwego dla swojej roli.
export default function RoleRedirect() {
  const { user, isLoadingAuth } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isLoadingAuth || !user) return;
    const target = panelForRole(user.role);

    // Świeże logowanie — zawsze panel właściwy dla roli, niezależnie od adresu powrotu.
    if (appParams.justLoggedIn) {
      appParams.justLoggedIn = false;
      if (!isInside(location.pathname, target)) navigate(target, { replace: true });
      return;
    }

    // Wejście do panelu niezgodnego z rolą — ciche przekierowanie do właściwego.
    const inPanel = PANEL_ROOTS.some((root) => isInside(location.pathname, root));
    if (inPanel && !isInside(location.pathname, target)) {
      navigate(target, { replace: true });
    }
  }, [user, isLoadingAuth, location.pathname, navigate]);

  return null;
}