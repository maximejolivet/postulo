import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, KeyRound, Plus, Search, Trash2 } from 'lucide-react';
import { ApiError, apiRequest } from '../api';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/overlays';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@/components/ui/table';
import { TextInput } from '@/components/ui/fields';
import { Avatar, Badge, Card, EmptyState } from '@/components/ui/surfaces';
import { Heading, Text } from '@/components/ui/typography';
import { SegmentedControl } from '@/components/ui/button';
import { usePersistedView } from '@/components/admin/view-switch';
import { formatDate, formatDateTime } from '@/lib/dates';
import type { AdminAccount } from '../types';

const MIN_PASSWORD = 12;

/**
 * Back office (ROLE_ADMIN). Métadonnées des comptes seulement : aucun contenu de
 * candidature, note, document ou proposition n'est affiché (BR-01).
 *
 * Tableau dense par défaut, vue cartes en option, création et détail dans un panneau latéral.
 */
export function AdminPage() {
  const [view, setView] = usePersistedView<'table' | 'cards'>('postulo.view.admin', 'table', ['table', 'cards']);
  const [selectedAccount, setSelectedAccount] = useState<AdminAccount | null>(null);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ email: '', displayName: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = useCallback(() => {
    apiRequest<{ items: AdminAccount[] }>('/api/admin/accounts')
      .then((data) => setAccounts(data.items))
      .catch((caught: unknown) => setMessage(caught instanceof ApiError ? caught.message : 'Chargement impossible.'));
  }, []);

  useEffect(load, [load]);

  const visibleAccounts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === '') return accounts;
    return accounts.filter((account) => account.displayName.toLowerCase().includes(needle) || account.email.toLowerCase().includes(needle));
  }, [accounts, query]);

  function openCreate() {
    setErrors({});
    setCreateOpen(true);
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (!form.email.trim()) local.email = 'L’adresse email est obligatoire.';
    if (!form.displayName.trim()) local.displayName = 'Le nom est obligatoire.';
    if (form.password.length < MIN_PASSWORD) local.password = `Au moins ${MIN_PASSWORD} caractères.`;
    setErrors(local);
    if (Object.keys(local).length > 0) return;
    try {
      await apiRequest('/api/admin/accounts', { method: 'POST', body: form });
      setForm({ email: '', displayName: '', password: '' });
      setCreateOpen(false);
      setAnnouncement('Compte créé.');
      load();
    } catch (caught) {
      setErrors(caught instanceof ApiError ? caught.errors : {});
      setMessage(caught instanceof ApiError ? caught.message : 'Création impossible.');
    }
  }

  async function reset(id: string) {
    try {
      await apiRequest(`/api/admin/accounts/${id}/password`, { method: 'PUT', body: { password: resetPassword } });
      setResetId(null);
      setResetPassword('');
      setAnnouncement('Mot de passe réinitialisé. Transmettez-le à l’utilisateur par un autre canal.');
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Réinitialisation impossible.');
    }
  }

  async function remove(id: string) {
    try {
      await apiRequest(`/api/admin/accounts/${id}`, { method: 'DELETE', body: { confirm: true } });
      setDeleteId(null);
      setAnnouncement('Compte supprimé avec ses données et fichiers.');
      load();
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : 'Suppression impossible.');
    }
  }

  /** Actions d'un compte (réinitialisation du mot de passe, suppression) : partagées par les vues tableau et cartes. */
  function accountActions(account: AdminAccount) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {resetId === account.id ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-56">
              <TextInput label="Nouveau mot de passe" type="password" autoComplete="new-password" value={resetPassword} onChange={(value) => setResetPassword(value)} />
            </div>
            <Button size="sm" label="Enregistrer" variant="primary" isDisabled={resetPassword.length < MIN_PASSWORD} onClick={() => reset(account.id)} />
            <Button size="sm" label="Annuler" variant="secondary" onClick={() => setResetId(null)} />
          </div>
        ) : (
          <Button variant="ghost" size="sm" isIconOnly label={`Réinitialiser le mot de passe de ${account.email}`} icon={<KeyRound aria-hidden="true" />} onClick={() => setResetId(account.id)} />
        )}
        {deleteId === account.id ? (
          <div className="flex flex-wrap items-center gap-2">
            <Text>Supprimer définitivement ce compte et ses fichiers ?</Text>
            <Button size="sm" variant="destructive" label="Supprimer" onClick={() => remove(account.id)} />
            <Button size="sm" variant="secondary" label="Annuler" onClick={() => setDeleteId(null)} />
          </div>
        ) : (
          <Button variant="ghost" size="sm" isIconOnly label={`Supprimer ${account.email}`} icon={<Trash2 aria-hidden="true" />} onClick={() => setDeleteId(account.id)} />
        )}
      </div>
    );
  }

  const emptyMessage = accounts.length === 0 ? 'Aucun compte pour l’instant.' : `Aucun compte ne correspond à « ${query.trim()} ».`;

  return (
    <section aria-labelledby="titre-admin" className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <Heading id="titre-admin" level={1}>
            Comptes
          </Heading>
          <Text tone="secondary">Administration des comptes. Les contenus personnels ne sont pas accessibles depuis cette page.</Text>
        </div>
        <Button variant="primary" label="Créer un compte" icon={<Plus aria-hidden="true" />} onClick={openCreate} />
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400">
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-64">
            <TextInput
              label="Filtrer les comptes par nom ou adresse email"
              hideLabel
              type="search"
              placeholder="Nom ou email"
              startIcon={<Search aria-hidden="true" />}
              value={query}
              onChange={(value) => setQuery(value)}
            />
          </div>
          <Text tone="secondary">{`${visibleAccounts.length} sur ${accounts.length}`}</Text>
        </div>
        <SegmentedControl
          label="Affichage"
          size="sm"
          value={view}
          options={[
            { value: 'table', label: 'Tableau' },
            { value: 'cards', label: 'Cartes' },
          ]}
          onChange={(value) => setView(value === 'cards' ? 'cards' : 'table')}
        />
      </div>

      {view === 'cards' ? (
        visibleAccounts.length === 0 ? (
          <EmptyState title={emptyMessage} />
        ) : (
          <ul aria-label="Comptes utilisateurs" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visibleAccounts.map((account) => (
              <li key={account.id}>
                <Card className="h-full">
                  <div className="flex items-center gap-3">
                    <Avatar name={account.displayName} />
                    <div className="grid min-w-0">
                      <Heading level={3}>{account.displayName}</Heading>
                      <Text tone="secondary">{account.email}</Text>
                    </div>
                  </div>
                  {account.isAdmin && <Badge variant="neutral" label="Administrateur" />}
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Créé le</dt>
                      <dd>{formatDate(account.createdAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Dernière connexion</dt>
                      <dd>{account.lastLoginAt ? formatDateTime(account.lastLoginAt) : 'Jamais'}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Candidatures</dt>
                      <dd>{String(account.applications)}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500 dark:text-gray-400">Documents</dt>
                      <dd>{String(account.documents)}</dd>
                    </div>
                  </dl>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                    <Button variant="secondary" size="sm" isIconOnly label={`Voir ${account.displayName}`} icon={<Eye aria-hidden="true" />} onClick={() => setSelectedAccount(account)} />
                    {accountActions(account)}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )
      ) : visibleAccounts.length === 0 ? (
        <EmptyState title={emptyMessage} />
      ) : (
        <Table>
          <caption className="sr-only">Comptes utilisateurs</caption>
          <TableHeader>
            <TableRow>
              <TableHeaderCell scope="col">Compte</TableHeaderCell>
              <TableHeaderCell scope="col">Créé le</TableHeaderCell>
              <TableHeaderCell scope="col">Dernière connexion</TableHeaderCell>
              <TableHeaderCell scope="col" className="text-right">Candidatures</TableHeaderCell>
              <TableHeaderCell scope="col" className="text-right">Documents</TableHeaderCell>
              <TableHeaderCell scope="col" className="text-right">Actions</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleAccounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar name={account.displayName} />
                    <div className="grid min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-800 dark:text-white/90">{account.displayName}</span>
                        {account.isAdmin && <Badge variant="neutral" label="Administrateur" />}
                      </div>
                      <span className="truncate text-xs text-gray-500 dark:text-gray-400">{account.email}</span>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{formatDate(account.createdAt)}</TableCell>
                <TableCell>{account.lastLoginAt ? formatDateTime(account.lastLoginAt) : 'Jamais'}</TableCell>
                <TableCell className="text-right tabular-nums">{String(account.applications)}</TableCell>
                <TableCell className="text-right tabular-nums">{String(account.documents)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-start justify-end gap-2">
                    <Button variant="ghost" size="sm" isIconOnly label={`Voir ${account.displayName}`} icon={<Eye aria-hidden="true" />} onClick={() => setSelectedAccount(account)} />
                    {accountActions(account)}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Drawer isOpen={createOpen} onOpenChange={setCreateOpen} label="Créer un compte">
        <form onSubmit={create} noValidate aria-label="Créer un compte" className="grid content-start gap-5">
          <div className="grid gap-1">
            <Heading level={2}>Créer un compte</Heading>
            <Text tone="secondary">Pas d’inscription publique : le compte est créé par un administrateur.</Text>
          </div>
          <TextInput label="Adresse email (obligatoire)" type="email" required value={form.email} error={errors.email} onChange={(value) => setForm({ ...form, email: value })} />
          <TextInput label="Nom affiché (obligatoire)" required value={form.displayName} error={errors.displayName} onChange={(value) => setForm({ ...form, displayName: value })} />
          <TextInput
            label={`Mot de passe initial (${MIN_PASSWORD} caractères minimum)`}
            type="password"
            autoComplete="new-password"
            required
            value={form.password}
            error={errors.password}
            onChange={(value) => setForm({ ...form, password: value })}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" label="Créer le compte" />
            <Button type="button" variant="secondary" label="Annuler" onClick={() => setCreateOpen(false)} />
          </div>
        </form>
      </Drawer>

      <Drawer
        isOpen={selectedAccount !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedAccount(null);
        }}
        label={selectedAccount?.displayName ?? 'Compte'}
      >
        {selectedAccount && (
          <div className="grid content-start gap-5">
            <div className="grid gap-1">
              <Heading level={2}>{selectedAccount.displayName}</Heading>
              <Text tone="secondary">{selectedAccount.email}</Text>
            </div>
            <dl className="divide-y divide-gray-200 border-y border-gray-200 dark:divide-gray-800 dark:border-gray-800">
              {[
                { label: 'Rôle', value: selectedAccount.isAdmin ? 'Administrateur' : 'Utilisateur' },
                { label: 'Créé le', value: formatDate(selectedAccount.createdAt) },
                { label: 'Dernière connexion', value: selectedAccount.lastLoginAt ? formatDateTime(selectedAccount.lastLoginAt) : 'Jamais' },
                { label: 'Candidatures', value: String(selectedAccount.applications) },
                { label: 'Documents', value: String(selectedAccount.documents) },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-gray-500 dark:text-gray-400">{item.label}</dt>
                  <dd className="font-semibold">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Drawer>
    </section>
  );
}
