import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { CHANNELS, ORIGINS, PRIORITIES, RECRUITMENT_MODES, label } from '../referential';
import type { ApplicationDetail, Contact, JobOffer, NamedRef, Page, Stage } from '../types';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Selector } from '@astryxdesign/core/Selector';
import { DateInput } from '@astryxdesign/core/DateInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';

interface ApplicationFormProps {
  mode: 'create' | 'edit';
  application?: ApplicationDetail;
  onSaved: (application: ApplicationDetail) => void;
  onCancel: () => void;
}

interface FormState {
  title: string;
  companyId: string;
  stageId: string;
  jobOfferId: string;
  endClientCompanyId: string;
  origin: string;
  channel: string;
  recruitmentMode: string;
  priority: string;
  sentOn: string;
  notes: string;
  contactIds: string[];
}

function initialState(application?: ApplicationDetail): FormState {
  return {
    title: application?.title ?? '',
    companyId: application?.company.id ?? '',
    stageId: application?.stage.id ?? '',
    jobOfferId: application?.jobOffer?.id ?? '',
    endClientCompanyId: application?.endClientCompany?.id ?? '',
    origin: application?.origin ?? 'offre',
    channel: application?.channel ?? 'email',
    recruitmentMode: application?.recruitmentMode ?? 'inconnu',
    priority: application?.priority ?? 'normale',
    sentOn: application?.sentOn ?? '',
    notes: application?.notes ?? '',
    contactIds: application?.contacts.map((contact) => contact.id) ?? [],
  };
}

/** Création et modification d'une candidature (UC-05). Le doublon potentiel est signalé, sans blocage (BR-11). */
export function ApplicationForm({ mode, application, onSaved, onCancel }: ApplicationFormProps) {
  const [form, setForm] = useState<FormState>(() => initialState(application));
  const [companies, setCompanies] = useState<NamedRef[]>([]);
  const [offers, setOffers] = useState<JobOffer[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void Promise.all([
      apiRequest<Page<NamedRef>>('/api/companies?perPage=100'),
      apiRequest<Page<JobOffer>>('/api/offers?perPage=100'),
      apiRequest<Page<Contact>>('/api/contacts?perPage=100'),
      apiRequest<Stage[]>('/api/pipeline-stages'),
    ]).then(([c, o, ct, s]) => {
      setCompanies(c.items);
      setOffers(o.items);
      setContacts(ct.items);
      setStages(s.filter((stage) => stage.active));
    });
  }, []);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (mode === 'create' && !form.companyId) {
      local.companyId = 'Choisissez l’entreprise recruteuse.';
    }
    if (mode === 'create' && !form.stageId) {
      local.stageId = 'Choisissez l’étape initiale.';
    }
    if (!form.title.trim() && !form.jobOfferId) {
      local.title = 'Saisissez un intitulé, ou choisissez une offre.';
    }
    setErrors(local);
    if (Object.keys(local).length > 0) {
      setFormError('Corrigez les champs signalés.');
      return;
    }

    const optional = (value: string) => (value.trim() === '' ? null : value);
    const common = {
      title: optional(form.title),
      jobOfferId: optional(form.jobOfferId),
      endClientCompanyId: optional(form.endClientCompanyId),
      origin: form.origin,
      channel: form.channel,
      recruitmentMode: form.recruitmentMode,
      priority: form.priority,
      sentOn: optional(form.sentOn),
      notes: optional(form.notes),
      contactIds: form.contactIds,
    };

    setSaving(true);
    setFormError(null);
    try {
      const saved =
        mode === 'create'
          ? await apiRequest<ApplicationDetail>('/api/applications', { method: 'POST', body: { ...common, companyId: form.companyId, stageId: form.stageId } })
          : await apiRequest<ApplicationDetail>(`/api/applications/${application?.id}`, { method: 'PATCH', body: common });
      setDuplicates(saved.possibleDuplicateIds ?? []);
      onSaved(saved);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErrors(caught.errors);
        setFormError(caught.message);
      } else {
        setFormError('Enregistrement impossible. Réessayez.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grid gap-3 rounded-lg border border-border bg-card p-5" onSubmit={handleSubmit} noValidate aria-labelledby="form-application-titre">
      <h2 id="form-application-titre">{mode === 'create' ? 'Nouvelle candidature' : 'Modifier la candidature'}</h2>
      {formError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {formError}
        </p>
      )}
      {duplicates.length > 0 && (
        <p role="status" className="text-sm font-semibold text-signal">
          Doublon potentiel : une candidature similaire existe déjà.{' '}
          {duplicates.map((id) => (
            <Link key={id} to={`/candidatures/${id}`}>
              voir la candidature n° {id}
            </Link>
          ))}
        </p>
      )}

      <TextInput
        label="Intitulé (obligatoire sans offre liée)"
        value={form.title}
        onChange={(next) => update('title', next)}
        status={errors.title ? { type: 'error', message: errors.title } : undefined}
      />

      {mode === 'create' && (
        <Selector
          label="Entreprise recruteuse (obligatoire)"
          status={errors.companyId ? { type: 'error', message: errors.companyId } : undefined}
          options={companies.map((company) => ({ value: company.id, label: company.name }))}
          hasClear
          placeholder="Choisir…"
          value={form.companyId || null}
          onChange={(v) => update('companyId', (v ?? ''))}
        />
      )}
      <Selector
        label="Offre liée (facultatif : vide pour une candidature spontanée)"
        options={offers.map((offer) => ({ value: offer.id, label: `${offer.title} — ${offer.company.name}` }))}
        hasClear
        placeholder="Aucune (candidature spontanée)"
        value={form.jobOfferId || null}
        onChange={(v) => update('jobOfferId', (v ?? ''))}
      />
      <Selector
        label="Entreprise cliente finale (ESN, cabinet ; facultatif)"
        description="Doit être différente de l’entreprise recruteuse."
        options={companies.map((company) => ({ value: company.id, label: company.name }))}
        hasClear
        placeholder="Aucune"
        value={form.endClientCompanyId || null}
        onChange={(v) => update('endClientCompanyId', (v ?? ''))}
      />

      {mode === 'create' && (
        <Selector
          label="Étape initiale (obligatoire)"
          status={errors.stageId ? { type: 'error', message: errors.stageId } : undefined}
          options={stages.map((stage) => ({ value: stage.id, label: stage.label }))}
          hasClear
          placeholder="Choisir…"
          value={form.stageId || null}
          onChange={(v) => update('stageId', (v ?? ''))}
        />
      )}
      <Selector
        label="Origine"
        options={ORIGINS.map((value) => ({ value, label: label(value) }))}
        value={form.origin || undefined}
        onChange={(v) => update('origin', (v ?? ''))}
      />
      <Selector
        label="Canal"
        options={CHANNELS.map((value) => ({ value, label: label(value) }))}
        value={form.channel || undefined}
        onChange={(v) => update('channel', (v ?? ''))}
      />
      <Selector
        label="Mode de recrutement"
        options={RECRUITMENT_MODES.map((value) => ({ value, label: label(value) }))}
        value={form.recruitmentMode || undefined}
        onChange={(v) => update('recruitmentMode', (v ?? ''))}
      />
      <Selector
        label="Priorité"
        options={PRIORITIES.map((value) => ({ value, label: label(value) }))}
        value={form.priority || undefined}
        onChange={(v) => update('priority', (v ?? ''))}
      />
      <DateInput
        label="Date d’envoi (facultative)"
        description="Laissez vide si la candidature n’est pas encore envoyée."
        value={(form.sentOn || undefined) as ComponentProps<typeof DateInput>['value']}
        onChange={(next) => update('sentOn', next ?? '')}
        status={errors.sentOn ? { type: 'error', message: errors.sentOn } : undefined}
      />

      <fieldset>
        <legend>Contacts impliqués</legend>
        {contacts.length === 0 && <p className="text-xs text-muted-foreground">Aucun contact. Vous pouvez en créer dans la rubrique Contacts.</p>}
        {contacts.map((contact) => (
          <CheckboxInput
            key={contact.id}
            label={contact.displayName}
            value={form.contactIds.includes(contact.id)}
            onChange={(checked) => update('contactIds', checked ? [...form.contactIds, contact.id] : form.contactIds.filter((id) => id !== contact.id))}
          />
        ))}
      </fieldset>

      <TextArea label="Notes" rows={4} value={form.notes} onChange={(next) => update('notes', next)} />

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
