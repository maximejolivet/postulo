import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { CHANNELS, ORIGINS, PRIORITIES, RECRUITMENT_MODES, label } from '../referential';
import type { ApplicationDetail, Contact, JobOffer, NamedRef, Page, Stage } from '../types';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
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

      <Field label="Intitulé (obligatoire sans offre liée)" error={errors.title}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} value={form.title} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => update('title', e.target.value)} />
        )}
      </Field>

      {mode === 'create' && (
        <Field label="Entreprise recruteuse (obligatoire)" error={errors.companyId}>
          {({ id, describedBy, invalid }) => (
            <Select id={id} value={form.companyId} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => update('companyId', e.target.value)}>
              <option value="">Choisir…</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <Field label="Offre liée (facultatif : vide pour une candidature spontanée)">
        {({ id, describedBy }) => (
          <Select id={id} value={form.jobOfferId} aria-describedby={describedBy} onChange={(e) => update('jobOfferId', e.target.value)}>
            <option value="">Aucune (candidature spontanée)</option>
            {offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.title} — {offer.company.name}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field label="Entreprise cliente finale (ESN, cabinet ; facultatif)" hint="Doit être différente de l’entreprise recruteuse.">
        {({ id, describedBy }) => (
          <Select id={id} value={form.endClientCompanyId} aria-describedby={describedBy} onChange={(e) => update('endClientCompanyId', e.target.value)}>
            <option value="">Aucune</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </Select>
        )}
      </Field>

      {mode === 'create' && (
        <Field label="Étape initiale (obligatoire)" error={errors.stageId}>
          {({ id, describedBy, invalid }) => (
            <Select id={id} value={form.stageId} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => update('stageId', e.target.value)}>
              <option value="">Choisir…</option>
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id}>
                  {stage.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <Field label="Origine">
        {({ id, describedBy }) => (
          <Select id={id} value={form.origin} aria-describedby={describedBy} onChange={(e) => update('origin', e.target.value)}>
            {ORIGINS.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Canal">
        {({ id, describedBy }) => (
          <Select id={id} value={form.channel} aria-describedby={describedBy} onChange={(e) => update('channel', e.target.value)}>
            {CHANNELS.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Mode de recrutement">
        {({ id, describedBy }) => (
          <Select id={id} value={form.recruitmentMode} aria-describedby={describedBy} onChange={(e) => update('recruitmentMode', e.target.value)}>
            {RECRUITMENT_MODES.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Priorité">
        {({ id, describedBy }) => (
          <Select id={id} value={form.priority} aria-describedby={describedBy} onChange={(e) => update('priority', e.target.value)}>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Date d’envoi (facultative)" hint="Laissez vide si la candidature n’est pas encore envoyée." error={errors.sentOn}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} type="date" value={form.sentOn} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => update('sentOn', e.target.value)} />
        )}
      </Field>

      <fieldset>
        <legend>Contacts impliqués</legend>
        {contacts.length === 0 && <p className="text-xs text-muted-foreground">Aucun contact. Vous pouvez en créer dans la rubrique Contacts.</p>}
        {contacts.map((contact) => (
          <label key={contact.id} className="flex items-center gap-2 text-sm">
            <Input
              type="checkbox"
              checked={form.contactIds.includes(contact.id)}
              onChange={(e) => update('contactIds', e.target.checked ? [...form.contactIds, contact.id] : form.contactIds.filter((id) => id !== contact.id))}
            />{' '}
            {contact.displayName}
          </label>
        ))}
      </fieldset>

      <Field label="Notes">
        {({ id, describedBy }) => (
          <Textarea id={id} rows={4} value={form.notes} aria-describedby={describedBy} onChange={(e) => update('notes', e.target.value)} />
        )}
      </Field>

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
