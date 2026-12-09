import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ApiError, apiRequest } from '@/app/api';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/overlays';
import { TextInput } from '@/components/ui/fields';
import { Heading, Text } from '@/components/ui/typography';

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
}

interface SearchResults {
  applications: SearchHit[];
  companies: SearchHit[];
  contacts: SearchHit[];
}

const DEBOUNCE_MS = 250;

const GROUPS: { key: keyof SearchResults; label: string; href: (id: string) => string }[] = [
  { key: 'applications', label: 'Candidatures', href: (id) => `/candidatures/${id}` },
  { key: 'companies', label: 'Entreprises', href: (id) => `/entreprises?id=${id}` },
  { key: 'contacts', label: 'Contacts', href: (id) => `/contacts?id=${id}` },
];

/**
 * Recherche globale (UC-22) : bouton dans l'en-tête et raccourci Ctrl/Cmd + K.
 * Les résultats sont groupés par type ; chacun ouvre sa fiche.
 */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if ('' === trimmed) {
      setResults(null);
      setStatus('idle');
      return;
    }
    let cancelled = false;
    setStatus('loading');
    const timer = window.setTimeout(() => {
      apiRequest<SearchResults>(`/api/search?q=${encodeURIComponent(trimmed)}`)
        .then((data) => {
          if (!cancelled) {
            setResults(data);
            setStatus('ready');
            setMessage(null);
          }
        })
        .catch((caught: unknown) => {
          if (!cancelled) {
            setResults(null);
            setStatus('error');
            setMessage(caught instanceof ApiError ? caught.message : 'Recherche impossible.');
          }
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const total = results ? GROUPS.reduce((sum, group) => sum + results[group.key].length, 0) : 0;

  // Flèches haut et bas entre les résultats ; la flèche bas depuis le champ rejoint le premier résultat.
  function moveBetweenResults(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a[href]'));
    const index = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (index === -1 && event.key === 'ArrowDown' && links.length > 0) {
      event.preventDefault();
      links[0].focus();
    } else if (index !== -1) {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? Math.min(index + 1, links.length - 1) : Math.max(index - 1, 0);
      links[next].focus();
    }
  }

  return (
    <>
      <Button variant="ghost" size="sm" isIconOnly icon={<Search aria-hidden="true" />} onClick={() => setOpen(true)} label="Recherche globale (Ctrl ou Cmd + K)" />
      <Dialog isOpen={open} onOpenChange={setOpen} label="Recherche globale">
        <div className="grid gap-4" onKeyDown={moveBetweenResults}>
          <TextInput label="Rechercher" description="Candidatures, entreprises et contacts. Ctrl ou Cmd + K ouvre cette recherche." value={query} onChange={setQuery} type="search" autoFocus />
          <div aria-live="polite">
            {status === 'idle' && <Text tone="secondary">Tapez pour chercher parmi vos candidatures, entreprises et contacts.</Text>}
            {status === 'loading' && <Text tone="secondary">Recherche en cours…</Text>}
            {status === 'error' && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{message}</p>}
            {status === 'ready' && total === 0 && <Text tone="secondary">Aucun résultat pour « {query.trim()} ».</Text>}
            {status === 'ready' && total > 0 && <Text tone="secondary">{total} résultat{total > 1 ? 's' : ''}.</Text>}
          </div>
          {/* Les résultats précédents restent affichés pendant la requête : pas de clignotement à chaque frappe. */}
          {results && total > 0 && (
            <div className="grid max-h-[60dvh] gap-4 overflow-y-auto">
              {GROUPS.filter((group) => results[group.key].length > 0).map((group) => (
                <section key={group.key} aria-label={group.label} className="grid gap-1">
                  <Heading level={3}>{group.label}</Heading>
                  <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                    {results[group.key].map((hit) => (
                      <li key={hit.id}>
                        <Link to={group.href(hit.id)} onClick={() => setOpen(false)} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm hover:underline">
                          <span className="font-medium">{hit.title}</span>
                          <span className="text-xs text-gray-600 dark:text-gray-400">{hit.subtitle}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
