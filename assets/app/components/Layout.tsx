import { NavLink, Outlet } from 'react-router-dom';

const NAV = [
  { to: '/', label: 'Tableau de bord', end: true },
  { to: '/candidatures', label: 'Candidatures', end: false },
  { to: '/entreprises', label: 'Entreprises', end: false },
  { to: '/contacts', label: 'Contacts', end: false },
  { to: '/offres', label: 'Offres', end: false },
  { to: '/taches', label: 'Tâches', end: false },
  { to: '/agenda', label: 'Agenda', end: false },
  { to: '/documents', label: 'Documents', end: false },
  { to: '/parametres', label: 'Paramètres', end: false },
] as const;

interface LayoutProps {
  onLogout: () => void;
  userName: string;
}

/** Navigation principale responsive ; lien d'évitement vers le contenu (WCAG 2.4.1). */
export function Layout({ onLogout, userName }: LayoutProps) {
  return (
    <div className="shell">
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <header className="topbar">
        <span className="brand">Postulo</span>
        <nav aria-label="Navigation principale">
          <ul>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="session">
          <span>{userName}</span>
          <button type="button" className="secondary" onClick={onLogout}>
            Se déconnecter
          </button>
        </div>
      </header>
      <main id="contenu" className="content">
        <Outlet />
      </main>
    </div>
  );
}
