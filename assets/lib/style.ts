export type StyleChoice = 'standard' | 'notion';

const KEY = 'postulo.style';

/** Style d'affichage propre au navigateur (préférence de confort, non métier). Repli sûr si le stockage est bloqué. */
export function getStyle(): StyleChoice {
  try {
    return window.localStorage.getItem(KEY) === 'notion' ? 'notion' : 'standard';
  } catch {
    return 'standard';
  }
}

export function applyStyle(choice: StyleChoice, root: HTMLElement = document.documentElement): void {
  if (choice === 'notion') {
    root.dataset.style = 'notion';
  } else {
    delete root.dataset.style;
  }
}

export function saveStyle(choice: StyleChoice): void {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    /* stockage indisponible : le style reste actif pour cette session */
  }
  applyStyle(choice);
}
