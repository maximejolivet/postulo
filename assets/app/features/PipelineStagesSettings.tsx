import { type FormEvent, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import type { Stage } from '../types';
import { CheckboxInput, Selector, TextInput } from '@/components/ui/fields';
import { Button } from '@/components/ui/button';
import { Heading } from '@/components/ui/typography';
import { Card } from '@/components/ui/surfaces';

const CATEGORIES = [
  { value: 'ouverte', label: 'Ouverte' },
  { value: 'suspendue', label: 'Suspendue' },
  { value: 'gagnée', label: 'Gagnée' },
  { value: 'perdue', label: 'Perdue' },
] as const;

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((category) => [category.value, category.label])) as Record<string, string>;

/** Étapes du pipeline : renommer, réordonner, ajouter, désactiver et réactiver (US-125, BR-20). */
export function PipelineStagesSettings() {
  const [stages, setStages] = useState<Stage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<string | null>('ouverte');
  const [disablingId, setDisablingId] = useState<string | null>(null);
  const [reassignTo, setReassignTo] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    try {
      setStages(await apiRequest<Stage[]>('/api/pipeline-stages'));
    } catch {
      setError('Impossible de charger les étapes du pipeline.');
    }
  }

  /** Exécute une modification, recharge la liste complète et annonce le résultat. */
  async function run(request: () => Promise<unknown>, message: string) {
    setError(null);
    setStatus(null);
    try {
      await request();
      setStages(await apiRequest<Stage[]>('/api/pipeline-stages'));
      setStatus(message);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Opération impossible.');
    }
  }

  function rename(stage: Stage) {
    const label = (drafts[stage.id] ?? stage.label).trim();
    if (label === '') {
      setError('Le libellé ne peut pas être vide.');
      return;
    }
    void run(() => apiRequest(`/api/pipeline-stages/${stage.id}`, { method: 'PATCH', body: { label } }), 'Libellé enregistré.').then(() =>
      setDrafts((current) => {
        const { [stage.id]: _saved, ...rest } = current;
        return rest;
      }),
    );
  }

  function toggleSentDate(stage: Stage, sentDateRequired: boolean) {
    void run(() => apiRequest(`/api/pipeline-stages/${stage.id}`, { method: 'PATCH', body: { sentDateRequired } }), 'Réglage enregistré.');
  }

  function move(stage: Stage, delta: -1 | 1) {
    if (!stages) return;
    const next = [...stages];
    const index = next.findIndex((item) => item.id === stage.id);
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void run(() => apiRequest('/api/pipeline-stages/order', { method: 'POST', body: { ids: next.map((item) => item.id) } }), 'Ordre enregistré.');
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newLabel.trim() === '' || newCategory === null) {
      setError('Indiquez un libellé et une catégorie.');
      return;
    }
    await run(() => apiRequest('/api/pipeline-stages', { method: 'POST', body: { label: newLabel.trim(), category: newCategory } }), 'Étape ajoutée.');
    setNewLabel('');
  }

  function confirmDisable(stage: Stage) {
    const body = stage.applicationCount > 0 ? { reassignTo } : {};
    void run(() => apiRequest(`/api/pipeline-stages/${stage.id}/disable`, { method: 'POST', body }), 'Étape désactivée.').then(() => {
      setDisablingId(null);
      setReassignTo(null);
    });
  }

  if (stages === null) {
    return (
      <section aria-labelledby="titre-etapes"><Card><div className="grid gap-3">
        <div id="titre-etapes"><Heading level={2}>Étapes du pipeline</Heading></div>
        {error ? <p role="alert" className="text-sm font-medium text-destructive">{error}</p> : <p role="status">Chargement des étapes…</p>}
      </div></Card></section>
    );
  }

  const active = stages.filter((stage) => stage.active);

  return (
    <section aria-labelledby="titre-etapes"><Card><div className="grid gap-4">
      <div id="titre-etapes"><Heading level={2}>Étapes du pipeline</Heading></div>
      <p className="text-sm text-muted-foreground">
        Une étape désactivée disparaît du Kanban, mais son historique est conservé. Si des candidatures y sont, choisissez où les réaffecter.
      </p>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {status && <p role="status" className="text-sm font-medium">{status}</p>}

      <ol aria-label="Étapes du pipeline" className="grid gap-3">
        {stages.map((stage, index) => {
          const draft = drafts[stage.id] ?? stage.label;
          const others = active.filter((other) => other.id !== stage.id);
          return (
            <li key={stage.id} className="grid gap-3 rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-56 flex-1">
                  <TextInput label={`Libellé de l’étape ${stage.label}`} hideLabel value={draft} onChange={(value) => setDrafts((current) => ({ ...current, [stage.id]: value }))} />
                </div>
                <Button variant="secondary" size="sm" label="Enregistrer le nom" isDisabled={draft.trim() === stage.label} onClick={() => rename(stage)} />
                <span className="text-sm text-muted-foreground">{CATEGORY_LABEL[stage.category] ?? stage.category}</span>
                <span className="text-sm font-medium">{stage.active ? 'Active' : 'Désactivée'}</span>
                {stage.applicationCount > 0 && <span className="text-sm text-muted-foreground">{stage.applicationCount} candidature(s)</span>}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" size="sm" label="Monter" aria-label={`Monter l’étape ${stage.label}`} isDisabled={index === 0} onClick={() => move(stage, -1)} />
                <Button variant="ghost" size="sm" label="Descendre" aria-label={`Descendre l’étape ${stage.label}`} isDisabled={index === stages.length - 1} onClick={() => move(stage, 1)} />
                <CheckboxInput label="Date d’envoi requise" value={stage.sentDateRequired} onChange={(value) => toggleSentDate(stage, value)} />
                {stage.active ? (
                  <Button variant="secondary" size="sm" label="Désactiver" onClick={() => { setDisablingId(stage.id); setReassignTo(null); }} />
                ) : (
                  <Button variant="secondary" size="sm" label="Réactiver" onClick={() => void run(() => apiRequest(`/api/pipeline-stages/${stage.id}/restore`, { method: 'POST', body: {} }), 'Étape réactivée.')} />
                )}
              </div>

              {disablingId === stage.id && (
                <div className="grid max-w-xl gap-3 rounded-md bg-muted p-3">
                  {stage.applicationCount > 0 ? (
                    <Selector
                      label={`Réaffecter les ${stage.applicationCount} candidature(s) vers`}
                      options={others.map((other) => ({ value: other.id, label: other.label }))}
                      value={reassignTo}
                      onChange={(value) => setReassignTo(value === '' ? null : value)}
                      placeholder="Choisir une étape"
                    />
                  ) : (
                    <p className="text-sm">Aucune candidature n’utilise cette étape.</p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <Button variant="destructive" size="sm" label="Confirmer la désactivation" isDisabled={stage.applicationCount > 0 && reassignTo === null} onClick={() => confirmDisable(stage)} />
                    <Button variant="secondary" size="sm" label="Annuler" onClick={() => setDisablingId(null)} />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <form onSubmit={handleCreate} noValidate className="grid max-w-xl gap-4 border-t border-border pt-4">
        <Heading level={3}>Ajouter une étape</Heading>
        <TextInput label="Libellé" value={newLabel} onChange={setNewLabel} />
        <Selector label="Catégorie" options={CATEGORIES.map((category) => ({ value: category.value, label: category.label }))} value={newCategory} onChange={setNewCategory} />
        <div><Button type="submit" variant="primary" label="Ajouter l’étape" /></div>
      </form>
    </div></Card></section>
  );
}
