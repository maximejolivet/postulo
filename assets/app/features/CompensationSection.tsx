import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Field } from '../components/Field';
import { label } from '../referential';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface Offer {
  id: string;
  status: string;
  editable: boolean;
  fixedSalaryAnnual: string | null;
  currency: string;
  variableAmount: string | null;
  variableDescription: string | null;
  employeeCategory: string;
  collectiveAgreement: string | null;
  remoteDaysPerWeek: number | null;
  paidLeaveDays: number | null;
  rttDays: number | null;
  benefits: string | null;
  receivedOn: string | null;
}

const STATUSES = ['brouillon', 'reçue', 'en négociation', 'acceptée', 'refusée', 'expirée'] as const;
const CATEGORIES = ['cadre', 'ETAM', 'autre', 'inconnu'] as const;

/** Propositions salariales d'une candidature (UC-15) : historique conservé, contenu figé après enregistrement. */
export function CompensationSection({ applicationId, onChanged }: { applicationId: string; onChanged: () => void }) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ fixedSalaryAnnual: '', variableAmount: '', variableDescription: '', employeeCategory: 'inconnu', remoteDaysPerWeek: '', paidLeaveDays: '', rttDays: '', benefits: '', receivedOn: '', status: 'brouillon' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    apiRequest<Offer[]>(`/api/applications/${applicationId}/compensation-offers`)
      .then(setOffers)
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, [applicationId]);

  useEffect(load, [load]);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: Record<string, unknown> = { status: form.status, employeeCategory: form.employeeCategory, currency: 'EUR' };
    for (const key of ['fixedSalaryAnnual', 'variableAmount', 'variableDescription', 'benefits', 'receivedOn'] as const) {
      if (form[key].trim()) body[key] = form[key].trim();
    }
    for (const key of ['remoteDaysPerWeek', 'paidLeaveDays', 'rttDays'] as const) {
      if (form[key].trim()) body[key] = Number(form[key]);
    }
    try {
      await apiRequest(`/api/applications/${applicationId}/compensation-offers`, { method: 'POST', body });
      setErrors({});
      setError(null);
      setForm((current) => ({ ...current, fixedSalaryAnnual: '', variableAmount: '', variableDescription: '', benefits: '', receivedOn: '' }));
      load();
      onChanged();
    } catch (caught) {
      setErrors(caught instanceof ApiError ? caught.errors : {});
      setError(caught instanceof ApiError ? caught.message : 'Enregistrement impossible.');
    }
  }

  async function changeStatus(offer: Offer, status: string) {
    try {
      await apiRequest(`/api/compensation-offers/${offer.id}`, { method: 'PATCH', body: { status } });
      load();
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Mise à jour impossible.');
    }
  }

  return (
    <section aria-labelledby="titre-propositions" className="grid gap-3 rounded-lg border border-border bg-card p-5">
      <h2 id="titre-propositions">Propositions salariales</h2>
      <p className="text-xs text-muted-foreground">Chaque proposition est conservée. Une proposition enregistrée ne se modifie plus : seul son statut évolue.</p>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {offers.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune proposition enregistrée.</p>
      ) : (
        <ul>
          {offers.map((offer) => (
            <li key={offer.id} className="grid gap-1 py-3 text-sm">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <strong>{offer.fixedSalaryAnnual ? `${offer.fixedSalaryAnnual} ${offer.currency} brut / an` : 'Montant non renseigné'}</strong>
                {offer.variableAmount && <span>Variable {offer.variableAmount} {offer.currency}</span>}
                {offer.receivedOn && <span>Reçue le {offer.receivedOn}</span>}
              </p>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>Statut cadre/ETAM : {label(offer.employeeCategory)}</span>
                {offer.remoteDaysPerWeek !== null && <span>Télétravail {offer.remoteDaysPerWeek} j/sem</span>}
                {offer.rttDays !== null && <span>RTT {offer.rttDays} j</span>}
                {offer.paidLeaveDays !== null && <span>Congés {offer.paidLeaveDays} j</span>}
              </p>
              <Field label="Statut">
                {({ id, describedBy }) => (
                  <Select id={id} value={offer.status} aria-describedby={describedBy} onChange={(e) => void changeStatus(offer, e.target.value)}>
                    {STATUSES.map((value) => (
                      <option key={value} value={value} disabled={value === 'brouillon' && !offer.editable}>
                        {label(value)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} noValidate aria-labelledby="titre-nouvelle-proposition">
        <h3 id="titre-nouvelle-proposition">Nouvelle proposition</h3>
        <Field label="Salaire fixe brut annuel (€)" error={errors.fixedSalaryAnnual} hint="Deux décimales maximum. Obligatoire hors brouillon.">
          {({ id, describedBy, invalid }) => <Input id={id} inputMode="decimal" value={form.fixedSalaryAnnual} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => set('fixedSalaryAnnual', e.target.value)} />}
        </Field>
        <Field label="Part variable (€)" error={errors.variableAmount}>
          {({ id, describedBy, invalid }) => <Input id={id} inputMode="decimal" value={form.variableAmount} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => set('variableAmount', e.target.value)} />}
        </Field>
        <Field label="Description de la part variable">
          {({ id, describedBy }) => <Input id={id} value={form.variableDescription} aria-describedby={describedBy} onChange={(e) => set('variableDescription', e.target.value)} />}
        </Field>
        <Field label="Statut cadre / ETAM">
          {({ id, describedBy }) => (
            <Select id={id} value={form.employeeCategory} aria-describedby={describedBy} onChange={(e) => set('employeeCategory', e.target.value)}>
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Télétravail (jours par semaine)" error={errors.remoteDaysPerWeek}>
          {({ id, describedBy, invalid }) => <Input id={id} type="number" min={0} max={7} value={form.remoteDaysPerWeek} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => set('remoteDaysPerWeek', e.target.value)} />}
        </Field>
        <Field label="Jours de RTT">
          {({ id, describedBy }) => <Input id={id} type="number" min={0} value={form.rttDays} aria-describedby={describedBy} onChange={(e) => set('rttDays', e.target.value)} />}
        </Field>
        <Field label="Jours de congés payés">
          {({ id, describedBy }) => <Input id={id} type="number" min={0} value={form.paidLeaveDays} aria-describedby={describedBy} onChange={(e) => set('paidLeaveDays', e.target.value)} />}
        </Field>
        <Field label="Avantages">
          {({ id, describedBy }) => <Textarea id={id} rows={2} value={form.benefits} aria-describedby={describedBy} onChange={(e) => set('benefits', e.target.value)} />}
        </Field>
        <Field label="Date de réception">
          {({ id, describedBy }) => <Input id={id} type="date" value={form.receivedOn} aria-describedby={describedBy} onChange={(e) => set('receivedOn', e.target.value)} />}
        </Field>
        <Field label="Statut initial">
          {({ id, describedBy }) => (
            <Select id={id} value={form.status} aria-describedby={describedBy} onChange={(e) => set('status', e.target.value)}>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit">Enregistrer la proposition</Button>
        </div>
      </form>
    </section>
  );
}
