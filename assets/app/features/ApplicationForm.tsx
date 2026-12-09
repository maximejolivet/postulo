import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { CHANNELS, ORIGINS, PRIORITIES, RECRUITMENT_MODES, label } from '../referential';
import type { ApplicationDetail, Contact, DocumentItem, JobOffer, NamedRef, Page, Stage } from '../types';
import { CheckboxInput } from '@/components/ui/fields';
import { TextArea } from '@/components/ui/fields';
import { Selector } from '@/components/ui/fields';
import { DateInput } from '@/components/ui/fields';
import { TextInput } from '@/components/ui/fields';
import { MultiSelector } from '@/components/ui/fields';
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
  cvDocumentId: string;
}

/** Origines qui peuvent exister sans offre (BR-09) : candidature spontanée, approche d'un recruteur. */
const NO_OFFER_ORIGINS = ['spontanée', 'approche recruteur'];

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
    cvDocumentId: application?.cvDocument?.id ?? '',
  };
}

/** Création et modification d'une candidature (UC-05). Le doublon potentiel est signalé, sans blocage (BR-11). */
export function ApplicationForm({ mode, application, onSaved, onCancel }: ApplicationFormProps) {
  const [form, setForm] = useState<FormState>(() => initialState(application));
  // Case « Sans offre » : pré-cochée pour une candidature existante sans offre.
  const [withoutOffer, setWithoutOffer] = useState(() => application !== undefined && application.jobOffer === null);
  const [companies, setCompanies] = useState<NamedRef[]>([]);
  const [offers, setOffers] = useState<JobOffer[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [cvs, setCvs] = useState<DocumentItem[]>([]);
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
      apiRequest<DocumentItem[]>('/api/documents'),
    ]).then(([c, o, ct, s, docs]) => {
      setCompanies(c.items);
      setOffers(o.items);
      setContacts(ct.items);
      setStages(s.filter((stage) => stage.active));
      setCvs(docs.filter((doc) => doc.type === 'CV'));
    });
  }, []);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  /** Cocher « Sans offre » retire l'offre et règle l'origine sur « spontanée » si elle n'en est pas déjà une. */
  function toggleWithoutOffer(checked: boolean) {
    setWithoutOffer(checked);
    if (checked) {
      update('jobOfferId', '');
      if (!NO_OFFER_ORIGINS.includes(form.origin)) {
        update('origin', 'spontanée');
      }
    } else if (NO_OFFER_ORIGINS.includes(form.origin)) {
      update('origin', 'offre');
    }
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
    if (!withoutOffer && !form.jobOfferId) {
      local.jobOfferId = 'Choisissez l’offre liée, ou cochez « Sans offre » pour une candidature spontanée.';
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
      cvDocumentId: optional(form.cvDocumentId),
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
    <form className="grid gap-3" onSubmit={handleSubmit} noValidate aria-label={mode === 'create' ? 'Nouvelle candidature' : 'Modifier la candidature'}>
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
        error={errors.title}
      />

      {mode === 'create' && (
        <Selector
          label="Entreprise recruteuse (obligatoire)"
          error={errors.companyId}
          options={companies.map((company) => ({ value: company.id, label: company.name }))}
          placeholder="Choisir…"
          value={form.companyId || null}
          onChange={(v) => update('companyId', (v ?? ''))}
        />
      )}
      <CheckboxInput label="Sans offre : candidature spontanée ou chasseur de tête" value={withoutOffer} onChange={toggleWithoutOffer} />
      {!withoutOffer && (
        <Selector
          label="Offre liée (obligatoire)"
          error={errors.jobOfferId}
          options={offers.map((offer) => ({ value: offer.id, label: `${offer.title} — ${offer.company.name}` }))}
          placeholder="Choisir une offre"
          value={form.jobOfferId || null}
          onChange={(v) => update('jobOfferId', (v ?? ''))}
        />
      )}
      <Selector
        label="Entreprise cliente finale (ESN, cabinet ; facultatif)"
        description="Doit être différente de l’entreprise recruteuse."
        options={companies.map((company) => ({ value: company.id, label: company.name }))}
        placeholder="Aucune"
        value={form.endClientCompanyId || null}
        onChange={(v) => update('endClientCompanyId', (v ?? ''))}
      />

      {mode === 'create' && (
        <Selector
          label="Étape initiale (obligatoire)"
          error={errors.stageId}
          options={stages.map((stage) => ({ value: stage.id, label: stage.label }))}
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
        error={errors.sentOn}
      />

      <MultiSelector
        label="Contacts impliqués"
        emptyText="Aucun contact. Créez-en dans la rubrique Contacts."
        options={contacts.map((contact) => ({ value: contact.id, label: contact.displayName }))}
        value={form.contactIds}
        onChange={(next) => update('contactIds', next)}
      />

      <Selector
        label="CV envoyé (facultatif)"
        options={[{ value: '', label: 'Aucun CV lié' }, ...cvs.map((doc) => ({ value: doc.id, label: doc.label }))]}
        value={form.cvDocumentId}
        onChange={(value) => update('cvDocumentId', value ?? '')}
      />

      <TextArea label="Notes" rows={4} value={form.notes} onChange={(next) => update('notes', next)} />

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" isDisabled={saving} label={saving ? 'Enregistrement…' : 'Enregistrer'} />
        <Button type="button" variant="secondary" onClick={onCancel} label="Annuler" />
      </div>
    </form>
  );
}
