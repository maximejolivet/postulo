/** Contrat de l'utilisateur courant renvoyé par l'API (champs exposés explicitement). */
export interface CurrentUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  theme: 'light' | 'dark' | 'system';
}
