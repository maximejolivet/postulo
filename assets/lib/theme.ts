export type ThemeChoice = 'light' | 'dark' | 'system';

/**
 * Applique le thème à <html> : classe `dark` (variante Tailwind) et color-scheme pour les contrôles natifs.
 * « system » suit la préférence du système, et se met à jour si elle change pendant la session.
 */
export function applyTheme(choice: ThemeChoice, highContrast = false): () => void {
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const render = () => {
    const dark = choice === 'dark' || (choice === 'system' && media.matches);
    root.classList.toggle('dark', dark);
    root.classList.toggle('contrast', highContrast);
    root.style.colorScheme = dark ? 'dark' : 'light';
  };
  render();
  if (choice !== 'system') return () => undefined;
  media.addEventListener('change', render);
  return () => media.removeEventListener('change', render);
}
