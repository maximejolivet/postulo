import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Briefcase, Building2, Check, FileText, Handshake, LayoutDashboard, LogOut, Menu, Monitor, Moon, PanelLeft, Settings, ShieldCheck, Sun, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ThemeChoice } from '@/lib/theme';
import { Button } from '@/components/ui/button';
import { Drawer, DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from '@/components/ui/overlays';
import { GlobalSearch } from './global-search';

const THEME_OPTIONS = [
  { value: 'light', label: 'Clair', icon: Sun },
  { value: 'dark', label: 'Sombre', icon: Moon },
  { value: 'system', label: 'Suivre le système', icon: Monitor },
] as const satisfies readonly { value: ThemeChoice; label: string; icon: typeof Sun }[];

const STORAGE_KEY = 'postulo.sidebar.collapsed';

/** Une couleur par rubrique : repère visuel rapide, toujours doublé du libellé. */
const ICON_TONES = {
  sky: 'text-sky-300',
  indigo: 'text-indigo-300',
  cyan: 'text-cyan-300',
  amber: 'text-amber-300',
  violet: 'text-violet-300',
  rose: 'text-rose-300',
  emerald: 'text-emerald-300',
  slate: 'text-slate-300',
} as const;

type IconTone = keyof typeof ICON_TONES;

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  tone: IconTone;
  end: boolean;
}

/** Trois sections : le suivi (ce qu'on fait), le carnet (qui on connaît), puis le compte. */
const NAV_SECTIONS: NavItem[][] = [
  [
    { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, tone: 'sky', end: true },
    { to: '/candidatures', label: 'Candidatures', icon: Briefcase, tone: 'indigo', end: false },
    { to: '/offres', label: 'Offres', icon: Handshake, tone: 'cyan', end: false },
  ],
  [
    { to: '/entreprises', label: 'Entreprises', icon: Building2, tone: 'amber', end: false },
    { to: '/contacts', label: 'Contacts', icon: Users, tone: 'violet', end: false },
    { to: '/documents', label: 'Documents', icon: FileText, tone: 'rose', end: false },
  ],
];

const ADMIN_ITEM: NavItem = { to: '/admin', label: 'Administration', icon: ShieldCheck, tone: 'emerald', end: false };
const SETTINGS_ITEM: NavItem = { to: '/parametres', label: 'Paramètres', icon: Settings, tone: 'slate', end: false };

const TITLES: Record<string, string> = {
  '/': 'Aujourd’hui',
  '/candidatures': 'Candidatures',
  '/entreprises': 'Entreprises',
  '/contacts': 'Contacts',
  '/offres': 'Offres',
  '/documents': 'Documents',
  '/admin': 'Administration',
  '/parametres': 'Paramètres',
};

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCollapsed(value: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Stockage indisponible (navigation privée, données bloquées) : la préférence n'est simplement pas gardée.
  }
}

/** Lien de navigation. L'élément actif a un fond, une barre d'accent et un texte blanc gras : pas seulement la couleur. */
function NavItemLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'relative flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm transition-colors',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-white/10 font-semibold text-white before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-full before:bg-brand-300 before:content-[""]'
            : 'text-brand-100 hover:bg-white/10 hover:text-white',
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cn('size-5 shrink-0', ICON_TONES[item.tone], !isActive && 'opacity-75')} aria-hidden="true" />
          <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Menu unique, utilisé par la barre latérale et par le tiroir mobile. */
function NavList({ label, collapsed, isAdmin, onNavigate }: { label: string; collapsed: boolean; isAdmin: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label={label} className="flex min-h-0 flex-1 flex-col gap-3">
      {NAV_SECTIONS.map((section, index) => (
        <div key={index} className={cn('grid gap-1', index > 0 && 'border-t border-white/10 pt-3')}>
          {section.map((item) => (
            <NavItemLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      ))}
      <div className="mt-auto grid gap-1 border-t border-white/10 pt-3">
        {isAdmin && <NavItemLink item={ADMIN_ITEM} collapsed={collapsed} onNavigate={onNavigate} />}
        <NavItemLink item={SETTINGS_ITEM} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}

interface AppShellProps {
  onLogout: () => void;
  userName: string;
  theme: ThemeChoice;
  onThemeChange: (theme: ThemeChoice) => void;
  isAdmin: boolean;
}

/**
 * Coque de l'application, sur le gabarit TailAdmin (MIT, voir NOTICE.md) : barre latérale encre repliable en mode
 * icônes, tiroir mobile, en-tête avec sélecteur de thème et menu du compte.
 */
export function AppShell({ onLogout, userName, isAdmin, theme, onThemeChange }: AppShellProps) {
  const currentTheme = THEME_OPTIONS.find((option) => option.value === theme) ?? THEME_OPTIONS[2];
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const title = TITLES[location.pathname] ?? (location.pathname.startsWith('/candidatures/') ? 'Candidature' : 'Postulo');

  function toggle() {
    setCollapsed((current) => {
      writeCollapsed(!current);
      return !current;
    });
  }

  return (
    <div className="grid min-h-screen md:grid-cols-[auto_1fr]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">
        Aller au contenu
      </a>

      <aside
        id="sidebar-toggle-target"
        aria-label="Barre latérale"
        className={cn('hidden flex-col gap-4 bg-brand-950 px-3 py-4 transition-[width] md:sticky md:top-0 md:flex md:h-screen', collapsed ? 'md:w-20' : 'md:w-64')}
      >
        <div className={cn('flex items-center gap-2 px-2', collapsed && 'justify-center px-0')}>
          <span className={cn('text-xl font-semibold tracking-tight text-white', collapsed && 'sr-only')}>Postulo</span>
        </div>
        <NavList label="Navigation principale" collapsed={collapsed} isAdmin={isAdmin} />
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-2 border-b border-gray-200 bg-white/90 px-4 backdrop-blur md:px-6 dark:border-gray-800 dark:bg-gray-900/90">
          <div className="md:hidden">
            <Button variant="ghost" size="sm" isIconOnly icon={<Menu />} onClick={() => setDrawerOpen(true)} label="Ouvrir la navigation" aria-haspopup="dialog" />
          </div>
          <div className="hidden md:block">
            <Button variant="ghost" size="sm" isIconOnly icon={<PanelLeft />} onClick={toggle} aria-expanded={!collapsed} aria-controls="sidebar-toggle-target" label={collapsed ? 'Afficher la barre latérale' : 'Réduire la barre latérale'} />
          </div>
          <p className="ml-1 text-sm font-medium text-gray-800 dark:text-white/90" aria-current="page">
            {title}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <GlobalSearch />
            <DropdownMenu alignment="end" menuWidth={200} button={{ label: `Thème : ${currentTheme.label}`, icon: <currentTheme.icon aria-hidden="true" />, iconOnly: true, 'aria-label': `Thème : ${currentTheme.label}` }}>
              {THEME_OPTIONS.map((option) => (
                <DropdownMenuItem key={option.value} icon={option.icon} label={option.label} endContent={theme === option.value ? <Check aria-hidden="true" className="size-4 text-brand-500" /> : undefined} onClick={() => onThemeChange(option.value)} />
              ))}
            </DropdownMenu>
            <DropdownMenu alignment="end" menuWidth={224} button={{ label: userName, 'aria-label': `Menu du compte de ${userName}` }}>
              <DropdownMenuItem icon={Settings} label="Paramètres" onClick={() => navigate('/parametres')} />
              {isAdmin && <DropdownMenuItem icon={ShieldCheck} label="Administration" onClick={() => navigate('/admin')} />}
              <DropdownMenuDivider />
              <DropdownMenuItem icon={LogOut} label="Se déconnecter" onClick={onLogout} />
            </DropdownMenu>
          </div>
        </header>
        {/* Pas de classe d'affichage (flex…) sur le dialog : elle écraserait « fermé = masqué » du navigateur. */}
        <Drawer isOpen={drawerOpen} onOpenChange={setDrawerOpen} label="Navigation" side="start" className="w-[min(18rem,85vw)] bg-brand-950 text-brand-100 dark:bg-brand-950">
          <div className="flex h-full flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xl font-semibold tracking-tight text-white">Postulo</span>
              <Button variant="ghost" size="sm" isIconOnly icon={<PanelLeft />} onClick={() => setDrawerOpen(false)} label="Fermer la navigation" />
            </div>
            <NavList label="Navigation mobile" collapsed={false} isAdmin={isAdmin} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </Drawer>
        <main id="contenu" className="mx-auto w-full max-w-12xl px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
