import { ApiError, apiRequest, resetCsrfToken } from '../api';
import type { CurrentUser } from '../types';

interface DashboardPageProps {
  user: CurrentUser;
  onLogout: () => void;
}

/** Écran provisoire de phase 1 : le tableau de bord réel arrive en phase 3. */
export function DashboardPage({ user, onLogout }: DashboardPageProps) {
  async function handleLogout() {
    try {
      await apiRequest<void>('/api/logout', { method: 'POST' });
    } catch (caught) {
      if (!(caught instanceof ApiError)) {
        throw caught;
      }
    } finally {
      resetCsrfToken();
      onLogout();
    }
  }

  return (
    <main id="contenu">
      <h1>Tableau de bord</h1>
      <p>Bonjour {user.displayName}.</p>
      <button type="button" onClick={handleLogout}>
        Se déconnecter
      </button>
    </main>
  );
}
