import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { label } from '../referential';
import { TextArea } from '@/components/ui/fields';
import { Selector } from '@/components/ui/fields';
import { DateInput } from '@/components/ui/fields';
import { TextInput } from '@/components/ui/fields';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { SidePanel } from '@/components/admin/side-panel';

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
  const [adding, setAdding] = useState(false);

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
      setAdding(false);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titre-propositions">Propositions salariales</h2>
        <Button variant="primary" size="sm" onClick={() => setAdding(true)} label="Nouvelle proposition" />
      </div>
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
              <Selector
                label="Statut"
                options={STATUSES.map((value) => ({ value, label: label(value), disabled: value === 'brouillon' && !offer.editable }))}
                value={offer.status || undefined}
                onChange={(v) => void changeStatus(offer, (v ?? ''))}
              />
            </li>
          ))}
        </ul>
      )}

      <SidePanel open={adding} onClose={() => setAdding(false)} title="Nouvelle proposition">
      <form onSubmit={add} noValidate aria-label="Nouvelle proposition">
        <TextInput
          label="Salaire fixe brut annuel (€)"
          description="Deux décimales maximum. Obligatoire hors brouillon."
          inputMode="decimal"
          value={form.fixedSalaryAnnual}
          onChange={(next) => set('fixedSalaryAnnual', next)}
          error={errors.fixedSalaryAnnual}
        />
        <TextInput
          label="Part variable (€)"
          inputMode="decimal"
          value={form.variableAmount}
          onChange={(next) => set('variableAmount', next)}
          error={errors.variableAmount}
        />
        <TextInput label="Description de la part variable" value={form.variableDescription} onChange={(next) => set('variableDescription', next)} />
        <Selector
          label="Statut cadre / ETAM"
          options={CATEGORIES.map((value) => ({ value, label: label(value) }))}
          value={form.employeeCategory || undefined}
          onChange={(v) => set('employeeCategory', (v ?? ''))}
        />
        <TextInput
          label="Télétravail (jours par semaine)"
          inputMode="numeric"
          value={form.remoteDaysPerWeek}
          onChange={(next) => set('remoteDaysPerWeek', next)}
          error={errors.remoteDaysPerWeek}
        />
        <TextInput label="Jours de RTT" inputMode="numeric" value={form.rttDays} onChange={(next) => set('rttDays', next)} />
        <TextInput label="Jours de congés payés" inputMode="numeric" value={form.paidLeaveDays} onChange={(next) => set('paidLeaveDays', next)} />
        <TextArea label="Avantages" rows={2} value={form.benefits} onChange={(next) => set('benefits', next)} />
        <DateInput
          label="Date de réception"
          value={(form.receivedOn || undefined) as ComponentProps<typeof DateInput>['value']}
          onChange={(next) => set('receivedOn', next ?? '')}
        />
        <Selector
          label="Statut initial"
          options={STATUSES.map((value) => ({ value, label: label(value) }))}
          value={form.status || undefined}
          onChange={(v) => set('status', (v ?? ''))}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="primary" label="Enregistrer la proposition" />
        </div>
      </form>
      </SidePanel>
    </section>
  );
}
