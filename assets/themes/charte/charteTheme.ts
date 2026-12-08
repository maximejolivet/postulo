import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

/*
 * Charte du back office : bleu encre (actions), ambre (relances et alertes), dense, rayons 6 px.
 * Chaque valeur est un couple [clair, sombre]. Contrastes WCAG AA vérifiés (scratchpad : contrast.mjs).
 */
export const charteTheme = defineTheme({
  name: 'charte',
  extends: neutralTheme,
  typography: {
    body: { family: 'Atkinson Hyperlegible Next', fallbacks: 'system-ui, sans-serif' },
    heading: { family: 'Atkinson Hyperlegible Next', fallbacks: 'system-ui, sans-serif' },
  },
  tokens: {
    '--color-background-body': ['#F4F6F8', '#0E1522'],
    '--color-background-card': ['#FFFFFF', '#151E2E'],
    '--color-background-surface': ['#FFFFFF', '#1B2638'],
    '--color-background-muted': ['#E9EDF2', '#1E2A3D'],
    '--color-text-primary': ['#101828', '#E8EEF7'],
    '--color-text-secondary': ['#475467', '#A7B3C6'],
    '--color-text-disabled': ['#98A2B3', '#5F6B80'],
    '--color-accent': ['#1F3A5F', '#9CC1EE'],
    '--color-on-accent': ['#FFFFFF', '#0E1522'],
    '--color-text-accent': ['#1F3A5F', '#9CC1EE'],
    '--color-warning': ['#E0A93B', '#E0A93B'],
    '--color-on-warning': ['#1C1404', '#1C1404'],
    '--color-text-warning': ['#8A5A00', '#F2C76B'],
    '--color-success': ['#15803D', '#6FD39B'],
    '--color-text-success': ['#15803D', '#6FD39B'],
    '--color-error': ['#B42318', '#FF8A7A'],
    '--color-text-error': ['#B42318', '#FF8A7A'],
    '--color-info': ['#1D4ED8', '#8CB8FF'],
    '--color-text-info': ['#1D4ED8', '#8CB8FF'],
    '--color-border': ['#E4E7EC', '#2A3649'],
    '--color-border-control': ['#767E8D', '#66738A'],
    '--radius-inner': '4px',
    '--radius-element': '6px',
    '--radius-container': '8px',
    '--radius-page': '10px',
    '--text-heading-1-weight': '600',
    '--text-heading-2-weight': '600',
    '--text-heading-3-weight': '600',
    '--text-heading-4-weight': '600',
    '--text-heading-5-weight': '600',
    '--text-heading-6-weight': '600',
  },
});
