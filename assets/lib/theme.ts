export type ThemeChoice = 'light' | 'dark' | 'system';

/** Applique le thème choisi : data-theme explicite, ou absence d'attribut pour suivre le système. */
export function applyTheme(choice: ThemeChoice, root: HTMLElement = document.documentElement): void {
  if (choice === 'system') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }
}
