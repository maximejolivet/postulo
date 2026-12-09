import { type FormEvent, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { fillTemplate, TEMPLATE_VARIABLES } from '../message-template';
import { Button } from '@/components/ui/button';
import { Selector, TextArea, TextInput } from '@/components/ui/fields';
import { Card } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';

export interface MessageTemplate {
  id: string;
  name: string;
  body: string;
}

/** Paramètres : gestion des modèles de messages (UC-24). Les modèles sont copiés, jamais envoyés. */
export function MessageTemplatesSection() {
  const [templates, setTemplates] = useState<MessageTemplate[] | null>(null);
  const [editing, setEditing] = useState<MessageTemplate | 'new' | null>(null);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  function load() {
    apiRequest<MessageTemplate[]>('/api/message-templates')
      .then(setTemplates)
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Impossible de charger les modèles.'));
  }

  useEffect(load, []);

  const [errors, setErrors] = useState<Record<string, string>>({});

  function startEditing(target: MessageTemplate | 'new') {
    setEditing(target);
    setName(target === 'new' ? '' : target.name);
    setBody(target === 'new' ? '' : target.body);
    setErrors({});
    setMessage(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    try {
      if (editing === 'new') {
        await apiRequest('/api/message-templates', { method: 'POST', body: { name, body } });
      } else if (editing) {
        await apiRequest(`/api/message-templates/${editing.id}`, { method: 'PATCH', body: { name, body } });
      }
      setEditing(null);
      setErrors({});
      setMessage('Modèle enregistré.');
      load();
    } catch (caught) {
      // Les erreurs de validation (422) sont rattachées à leur champ ; le message global reste visible.
      setErrors(caught instanceof ApiError ? caught.errors : {});
      setMessage(caught instanceof ApiError ? caught.message : 'Enregistrement impossible.');
    }
  }

  async function remove(template: MessageTemplate) {
    setMessage(null);
    try {
      await apiRequest(`/api/message-templates/${template.id}`, { method: 'DELETE' });
      setConfirmId(null);
      setMessage('Modèle supprimé.');
      load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    }
  }

  return (
    <section aria-labelledby="titre-modeles"><Card><div className="grid gap-3">
      <div id="titre-modeles"><Heading level={2}>Modèles de messages</Heading></div>
      <Text tone="secondary">
        Variables disponibles : {TEMPLATE_VARIABLES.map((variable) => `{${variable}}`).join(', ')}. Les modèles sont copiés depuis la fiche candidature ; rien n’est envoyé automatiquement.
      </Text>
      {message && <p role="status" className="text-sm font-medium">{message}</p>}

      {templates === null ? (
        <Text tone="secondary" aria-busy="true">Chargement des modèles…</Text>
      ) : templates.length === 0 ? (
        <Text tone="secondary">Aucun modèle pour l’instant.</Text>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {templates.map((template) => (
            <li key={template.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="text-sm font-medium">{template.name}</span>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" aria-label={`Modifier ${template.name}`} onClick={() => startEditing(template)}>Modifier</Button>
                {confirmId === template.id ? (
                  <>
                    <Button variant="destructive" size="sm" aria-label={`Confirmer la suppression de ${template.name}`} onClick={() => void remove(template)}>Confirmer la suppression</Button>
                    <Button variant="secondary" size="sm" onClick={() => setConfirmId(null)}>Annuler</Button>
                  </>
                ) : (
                  <Button variant="secondary" size="sm" aria-label={`Supprimer ${template.name}`} onClick={() => setConfirmId(template.id)}>Supprimer</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing === null ? (
        <div><Button variant="secondary" size="sm" onClick={() => startEditing('new')} label="Nouveau modèle" /></div>
      ) : (
        <form onSubmit={save} className="grid gap-3" aria-label={editing === 'new' ? 'Nouveau modèle' : 'Modifier le modèle'}>
          <TextInput label="Nom du modèle" value={name} onChange={setName} required maxLength={100} description="100 caractères maximum." error={errors.name} />
          <TextArea label="Texte" value={body} onChange={setBody} required rows={6} maxLength={5000} description="5 000 caractères maximum." error={errors.body} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" label="Enregistrer" />
            <Button variant="secondary" size="sm" onClick={() => setEditing(null)} label="Annuler" />
          </div>
        </form>
      )}
    </div></Card></section>
  );
}

/** Fiche candidature : choisir un modèle, compléter les variables, copier le texte (UC-24). */
export function MessageTemplatePanel({ applicationTitle, companyName }: { applicationTitle: string; companyName: string }) {
  const [templates, setTemplates] = useState<MessageTemplate[] | null>(null);
  const [templateId, setTemplateId] = useState<string | undefined>(undefined);
  const [interlocutor, setInterlocutor] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<MessageTemplate[]>('/api/message-templates')
      .then(setTemplates)
      .catch(() => setStatus('Impossible de charger les modèles.'));
  }, []);

  const chosen = templates?.find((template) => template.id === templateId);
  const filled = chosen ? fillTemplate(chosen.body, { entreprise: companyName, poste: applicationTitle, interlocuteur: interlocutor }) : null;

  async function copy() {
    if (!filled) {
      return;
    }
    try {
      await navigator.clipboard.writeText(filled.text);
      setStatus('Texte copié.');
    } catch {
      setStatus('Copie impossible : sélectionnez le texte manuellement.');
    }
  }

  return (
    <section aria-labelledby="titre-modeles-fiche"><Card><div className="grid gap-3">
      <div id="titre-modeles-fiche"><Heading level={2}>Message</Heading></div>
      {templates === null && !status && <Text tone="secondary" aria-busy="true">Chargement des modèles…</Text>}
      {templates !== null && templates.length === 0 && <Text tone="secondary">Aucun modèle. Créez-en dans les paramètres.</Text>}
      {templates !== null && templates.length > 0 && (
        <>
          <Selector
            label="Modèle"
            options={templates.map((template) => ({ value: template.id, label: template.name }))}
            value={templateId}
            onChange={(value) => setTemplateId(value ?? undefined)}
          />
          <TextInput label="Interlocuteur" description="Remplit la variable {interlocuteur}." value={interlocutor} onChange={setInterlocutor} />
          {filled && (
            <>
              {filled.missing.length > 0 && (
                <p role="status" className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  Variable à compléter : {filled.missing.map((variable) => `{${variable}}`).join(', ')}
                </p>
              )}
              <p className="whitespace-pre-wrap rounded-lg border border-gray-200 p-3 text-sm dark:border-gray-800">{filled.text}</p>
              <div>
                <Button variant="secondary" size="sm" onClick={() => void copy()} isDisabled={filled.missing.length > 0} label="Copier le texte" />
                {filled.missing.length > 0 && <Text tone="secondary">Complétez les variables avant de copier le texte.</Text>}
              </div>
            </>
          )}
          {!filled && <Text tone="secondary">Choisissez un modèle pour voir le message.</Text>}
        </>
      )}
      {status && <p role="status" className="text-sm">{status}</p>}
    </div></Card></section>
  );
}
