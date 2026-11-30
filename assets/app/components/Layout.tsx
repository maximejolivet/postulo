import { NavLink, Outlet } from 'react-router-dom';
import { Briefcase, Building2, CalendarDays, CheckSquare, FileText, LayoutDashboard, LogOut, Settings, ShieldCheck, Users, Handshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/candidatures', label: 'Candidatures', icon: Briefcase, end: false },
  { to: '/taches', label: 'Tâches', icon: CheckSquare, end: false },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays, end: false },
  { to: '/entreprises', label: 'Entreprises', icon: Building2, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/offres', label: 'Offres', icon: Handshake, end: false },
  { to: '/documents', label: 'Documents', icon: FileText, end: false },
] as const;

interface LayoutProps {
  onLogout: () => void;
  userName: string;
  isAdmin: boolean;
}

/**
 * Structure : navigation latérale sur bureau, en tête compacte sur mobile.
 * L'élément actif est repéré par une barre et le gras, pas seulement par la couleur.
 */
export function Layout({ onLogout, userName, isAdmin }: LayoutProps) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
        Aller au contenu
      </a>
      <aside className="flex flex-col gap-6 border-b border-border bg-card/60 px-4 py-4 md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r md:px-5 md:py-6">
        <div className="font-serif text-xl font-semibold tracking-tight">Postulo</div>
        <nav aria-label="Navigation principale" className="-mx-2 overflow-x-auto md:overflow-visible">
          <ul className="flex gap-1 md:grid md:gap-0.5">
            {NAV.map((item) => (
              <li key={item.to} className="shrink-0">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex h-10 items-center gap-2.5 rounded-md border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent',
                      isActive ? 'border-primary bg-accent font-semibold' : 'border-transparent text-muted-foreground',
                    )
                  }
                >
                  <item.icon className="size-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
            {isAdmin && (
              <li className="shrink-0">
                <NavLink to="/admin" className={({ isActive }) => cn('flex h-10 items-center gap-2.5 rounded-md border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent', isActive ? 'border-primary bg-accent font-semibold' : 'border-transparent text-muted-foreground')}>
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  Administration
                </NavLink>
              </li>
            )}
            <li className="shrink-0">
              <NavLink
                to="/parametres"
                className={({ isActive }) =>
                  cn(
                    'flex h-10 items-center gap-2.5 rounded-md border-l-2 px-3 text-sm text-foreground transition-colors hover:bg-accent',
                    isActive ? 'border-primary bg-accent font-semibold' : 'border-transparent text-muted-foreground',
                  )
                }
              >
                <Settings className="size-4" aria-hidden="true" />
                Paramètres
              </NavLink>
            </li>
          </ul>
        </nav>
        <div className="mt-auto flex items-center justify-between gap-3 md:flex-col md:items-stretch">
          <span className="truncate text-sm text-muted-foreground">{userName}</span>
          <Button variant="outline" size="sm" onClick={onLogout}>
            <LogOut aria-hidden="true" />
            Se déconnecter
          </Button>
        </div>
      </aside>
      <main id="contenu" className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
        <Outlet />
      </main>
    </div>
  );
}
