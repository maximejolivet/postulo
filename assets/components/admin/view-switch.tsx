import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/button';

export interface ViewOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Mémorise le choix d'affichage par page dans ce navigateur (préférence de confort, non métier).
 * Repli sûr : si le stockage est bloqué, le choix vaut pour la session seulement.
 */
export function usePersistedView<T extends string>(storageKey: string, fallback: T, allowed: readonly T[]): [T, (next: T) => void] {
  const [view, setViewState] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(storageKey) as T | null;
      return stored && allowed.includes(stored) ? stored : fallback;
    } catch {
      return fallback;
    }
  });
  const setView = (next: T) => {
    setViewState(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      /* stockage indisponible : le choix reste pour cette session */
    }
  };
  return [view, setView];
}

interface ViewSwitchProps<T extends string> {
  label: string;
  value: T;
  options: ViewOption<T>[];
  onChange: (next: T) => void;
}

/** Bascule Cartes / Tableau (ou autres vues) : groupe de boutons à état annoncé (aria-pressed). */
export function ViewSwitch<T extends string>({ label, value, options, onChange }: ViewSwitchProps<T>) {
  return <SegmentedControl label={label} value={value} options={options} onChange={onChange} size="sm" />;
}
