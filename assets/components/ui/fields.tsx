import { useId, useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const CONTROL =
  'w-full min-w-0 rounded-[10px] border border-gray-500 bg-white text-sm text-gray-800 shadow-theme-xs outline-hidden transition-colors placeholder:text-gray-400 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 aria-invalid:border-red-500 aria-invalid:ring-3 aria-invalid:ring-red-500/20 dark:border-gray-400 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-gray-500 dark:focus:border-brand-500/40 dark:disabled:bg-gray-800/50 dark:disabled:text-gray-500';

/** Identifiants et attributs d'accessibilité partagés par tous les champs. */
function useFieldIds(id: string | undefined, description: string | undefined, error: string | undefined, invalid = false) {
  const generated = useId();
  const fieldId = id ?? generated;
  const helpId = description || error ? `${fieldId}-help` : undefined;
  return { fieldId, helpId, ariaProps: { 'aria-invalid': error || invalid ? true : undefined, 'aria-describedby': helpId } as const };
}

function FieldFrame({ fieldId, label, helpId, description, error, hideLabel = false, children }: { fieldId: string; label: string; helpId?: string; description?: string; error?: string; hideLabel?: boolean; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={fieldId} className={cn('text-sm font-medium text-gray-700 dark:text-gray-400', hideLabel && 'sr-only')}>
        {label}
      </label>
      {children}
      {helpId && (
        <p id={helpId} role={error ? 'alert' : undefined} className={cn('text-xs', error ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400')}>
          {error ?? description}
        </p>
      )}
    </div>
  );
}

interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  label: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
  error?: string;
  /** Champ en erreur sans message propre (l'erreur est annoncée ailleurs). */
  invalid?: boolean;
  /** Libellé masqué visuellement (reste lu par les lecteurs d'écran). */
  hideLabel?: boolean;
  description?: string;
  startIcon?: ReactNode;
}

export function TextInput({ label, value, onChange, error, invalid, hideLabel, description, id, startIcon, className, ...props }: TextInputProps) {
  const { fieldId, helpId, ariaProps } = useFieldIds(id, description, error, invalid);
  const input = (
    <input
      {...props}
      id={fieldId}
      value={value ?? ''}
      onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
      className={cn(CONTROL, 'h-11 px-4', startIcon && 'pl-10', className)}
      {...ariaProps}
    />
  );
  return (
    <FieldFrame fieldId={fieldId} label={label} helpId={helpId} description={description} error={error} hideLabel={hideLabel}>
      {startIcon ? (
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-500 [&_svg]:size-4">{startIcon}</span>
          {input}
        </div>
      ) : (
        input
      )}
    </FieldFrame>
  );
}

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  description?: string;
}

export function TextArea({ label, value, onChange, error, description, id, className, ...props }: TextAreaProps) {
  const { fieldId, helpId, ariaProps } = useFieldIds(id, description, error);
  return (
    <FieldFrame fieldId={fieldId} label={label} helpId={helpId} description={description} error={error}>
      <textarea {...props} id={fieldId} value={value ?? ''} onChange={(event) => onChange(event.target.value)} className={cn(CONTROL, 'min-h-20 px-4 py-2.5', className)} {...ariaProps} />
    </FieldFrame>
  );
}

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

const CHIP = 'rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300';
const OPTION_ROW = 'flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-gray-800 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-white/5 has-[:disabled]:cursor-not-allowed has-[:disabled]:text-gray-400';

interface ChoiceDropdownProps {
  label: string;
  hideLabel?: boolean;
  description?: string;
  error?: string;
  /** Contenu affiché dans le champ fermé : tags des valeurs choisies, ou libellé de remplacement. */
  summary: ReactNode;
  children: ReactNode;
}

/**
 * Structure commune des listes déroulantes : le champ fermé affiche la sélection en tags,
 * le panneau (`details` natif) contient les options. Clavier et lecteurs d'écran fonctionnent sans code additionnel.
 */
function ChoiceDropdown({ label, hideLabel, description, error, summary, children }: ChoiceDropdownProps) {
  const { helpId, ariaProps } = useFieldIds(undefined, description, error);
  const legendId = useId();
  return (
    <div role="group" aria-labelledby={legendId} aria-describedby={helpId} aria-invalid={ariaProps['aria-invalid']} className="grid min-w-0 gap-1.5">
      <span id={legendId} className={cn('text-sm font-medium text-gray-700 dark:text-gray-400', hideLabel && 'sr-only')}>
        {label}
      </span>
      <details className="group relative">
        <summary className={cn(CONTROL, 'flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-1.5 px-3 py-1.5')}>
          {summary}
          <ChevronDown aria-hidden="true" className="ml-auto size-4 shrink-0 text-gray-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-1 grid max-h-56 gap-1 overflow-y-auto rounded-[10px] border border-gray-500 bg-white p-2 shadow-theme-md dark:border-gray-400 dark:bg-gray-900">{children}</div>
      </details>
      {helpId && (
        <p id={helpId} role={error ? 'alert' : undefined} className={cn('text-xs', error ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400')}>
          {error ?? description}
        </p>
      )}
    </div>
  );
}

interface SelectorProps {
  label: string;
  options: readonly Option[];
  value: string | null | undefined;
  onChange: (value: string) => void;
  /** Libellé de l'option vide, proposée pour effacer le choix. */
  placeholder?: string;
  error?: string;
  description?: string;
  /** Libellé masqué visuellement (reste lu par les lecteurs d'écran). */
  hideLabel?: boolean;
}

/** Choix unique : liste déroulante à tag. Le choix d'une option referme le panneau. */
export function Selector({ label, options, value, onChange, placeholder = 'Choisir…', error, description, hideLabel }: SelectorProps) {
  const name = useId();
  const [query, setQuery] = useState('');
  const current = options.find((option) => option.value === value);
  const needle = normalize(query);
  const visible = options.filter((option) => normalize(option.label).includes(needle));
  return (
    <ChoiceDropdown
      label={label}
      hideLabel={hideLabel}
      description={description}
      error={error}
      summary={current ? <span className={CHIP}>{current.label}</span> : <span className="text-gray-400 dark:text-gray-500">{placeholder}</span>}
    >
      <input
        type="search"
        aria-label={`Rechercher dans ${label.toLowerCase()}`}
        placeholder="Rechercher…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        // Entrée ne doit pas soumettre le formulaire englobant.
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        className={cn(CONTROL, 'h-9 px-3 text-sm')}
      />
      <div role="radiogroup" aria-label={label} className="grid gap-1">
        <label className={OPTION_ROW}>
          <input type="radio" name={name} className="size-4 accent-brand-500" checked={!value} onChange={(event) => { onChange(''); event.currentTarget.closest('details')?.removeAttribute('open'); }} />
          <span className="text-gray-500 dark:text-gray-400">{placeholder}</span>
        </label>
        {visible.map((option) => (
          <label key={option.value} className={OPTION_ROW}>
            <input
              type="radio"
              name={name}
              value={option.value}
              disabled={option.disabled}
              className="size-4 accent-brand-500"
              checked={value === option.value}
              onChange={(event) => { onChange(option.value); event.currentTarget.closest('details')?.removeAttribute('open'); }}
            />
            {option.label}
          </label>
        ))}
        {visible.length === 0 && <p className="p-1 text-sm text-gray-500 dark:text-gray-400">Aucun résultat.</p>}
      </div>
    </ChoiceDropdown>
  );
}

/** Recherche insensible à la casse et aux accents. */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

interface MultiSelectorProps {
  label: string;
  options: readonly Option[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  error?: string;
  description?: string;
}

/** Choix multiples : liste déroulante dont chaque valeur choisie s'affiche en tag. */
export function MultiSelector({ label, options, value, onChange, placeholder = 'Choisir…', emptyText = 'Aucun élément disponible.', error, description }: MultiSelectorProps) {
  const selected = options.filter((option) => value.includes(option.value));
  return (
    <ChoiceDropdown
      label={label}
      description={description}
      error={error}
      summary={
        selected.length === 0 ? (
          <span className="text-gray-400 dark:text-gray-500">{placeholder}</span>
        ) : (
          selected.map((option) => (
            <span key={option.value} className={CHIP}>
              {option.label}
            </span>
          ))
        )
      }
    >
      {options.length === 0 ? (
        <p className="p-1 text-sm text-gray-500 dark:text-gray-400">{emptyText}</p>
      ) : (
        options.map((option) => (
          <label key={option.value} className={OPTION_ROW}>
            <input
              type="checkbox"
              className="size-4 accent-brand-500"
              checked={value.includes(option.value)}
              onChange={(event) => onChange(event.target.checked ? [...value, option.value] : value.filter((item) => item !== option.value))}
            />
            {option.label}
          </label>
        ))
      )}
    </ChoiceDropdown>
  );
}

export function CheckboxInput({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const generated = useId();
  return (
    <label htmlFor={generated} className="flex cursor-pointer items-center gap-2.5 text-sm text-gray-700 dark:text-gray-300">
      <input id={generated} type="checkbox" className="size-4 accent-brand-500" checked={value} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

interface DateFieldProps {
  label: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
  error?: string;
  description?: string;
  id?: string;
}

/** Date sans heure (JJ/MM/AAAA selon la langue du navigateur) : valeur AAAA-MM-JJ. */
export function DateInput(props: DateFieldProps) {
  return <DateControl {...props} type="date" />;
}

/** Instant local : la valeur est convertie en UTC côté serveur. */
export function DateTimeInput(props: DateFieldProps) {
  return <DateControl {...props} type="datetime-local" />;
}

function DateControl({ type, label, value, onChange, error, description, id }: DateFieldProps & { type: 'date' | 'datetime-local' }) {
  const { fieldId, helpId, ariaProps } = useFieldIds(id, description, error);
  return (
    <FieldFrame fieldId={fieldId} label={label} helpId={helpId} description={description} error={error}>
      <input id={fieldId} type={type} value={value ?? ''} onChange={(event) => onChange(event.target.value)} className={cn(CONTROL, 'h-11 px-3')} {...ariaProps} />
    </FieldFrame>
  );
}

interface FileInputProps {
  label: string;
  accept?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  description?: string;
}

export function FileInput({ label, accept, value, onChange, error, description }: FileInputProps) {
  const { fieldId, helpId, ariaProps } = useFieldIds(undefined, description, error);
  return (
    <FieldFrame fieldId={fieldId} label={label} helpId={helpId} description={description} error={error}>
      <input
        id={fieldId}
        type="file"
        accept={accept}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        className={cn(CONTROL, 'h-11 px-3 py-2 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand-600 dark:file:bg-brand-500/15 dark:file:text-brand-300')}
        {...ariaProps}
      />
      {value && <span className="sr-only">Fichier choisi : {value.name}</span>}
    </FieldFrame>
  );
}
