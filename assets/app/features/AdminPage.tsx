import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Drawer } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { Eye, KeyRound, Plus, Trash2 } from 'lucide-react';
import { usePersistedView } from '@/components/admin/view-switch';
import type { AdminAccount } from '../types';

const MIN_PASSWORD = 12;

/**
 * Back office (ROLE_ADMIN), en composants Astryx. Métadonnées des comptes seulement : aucun contenu de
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
      <HStack gap={2} align="center" justify="end" wrap="wrap">
        {resetId === account.id ? (
          <HStack gap={2} align="end" wrap="wrap">
            <TextInput
              label="Nouveau mot de passe"
              type="password"
              autoComplete="new-password"
              size="sm"
              width={220}
              value={resetPassword}
              onChange={(value) => setResetPassword(value)}
            />
            <Button size="sm" label="Enregistrer" variant="primary" isDisabled={resetPassword.length < MIN_PASSWORD} clickAction={() => reset(account.id)} />
            <Button size="sm" label="Annuler" variant="secondary" onClick={() => setResetId(null)} />
          </HStack>
        ) : (
          <Button
            variant="ghost"
            isIconOnly
            label={`Réinitialiser le mot de passe de ${account.email}`}
            tooltip="Réinitialiser le mot de passe"
            icon={<KeyRound aria-hidden="true" />}
            onClick={() => setResetId(account.id)}
          />
        )}
        {deleteId === account.id ? (
          <HStack gap={2} align="center" wrap="wrap">
            <Text size="sm">Supprimer définitivement ce compte et ses fichiers ?</Text>
            <Button size="sm" variant="destructive" label="Supprimer" clickAction={() => remove(account.id)} />
            <Button size="sm" variant="secondary" label="Annuler" onClick={() => setDeleteId(null)} />
          </HStack>
        ) : (
          <Button variant="ghost" isIconOnly label={`Supprimer ${account.email}`} icon={<Trash2 aria-hidden="true" />} onClick={() => setDeleteId(account.id)} />
        )}
      </HStack>
    );
  }

  // Table exige des objets littéraux (signature d'index) : copie plate de chaque compte.
  const tableRows = useMemo(() => visibleAccounts.map((account) => ({ ...account })), [visibleAccounts]);

  const emptyMessage = accounts.length === 0 ? 'Aucun compte pour l’instant.' : `Aucun compte ne correspond à « ${query.trim()} ».`;

  return (
    <section aria-labelledby="titre-admin">
      <VStack gap={6}>
        <HStack gap={4} align="end" justify="between" wrap="wrap">
          <VStack gap={1}>
            <Heading id="titre-admin" level={1}>
              Comptes
            </Heading>
            <Text color="secondary">Administration des comptes. Les contenus personnels ne sont pas accessibles depuis cette page.</Text>
          </VStack>
          <Button variant="primary" label="Créer un compte" icon={<Plus aria-hidden="true" />} onClick={openCreate} />
        </HStack>

        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
        {message && (
          <div role="alert">
            <Text color="primary" weight="semibold">
              {message}
            </Text>
          </div>
        )}

        <HStack gap={3} align="center" justify="between" wrap="wrap">
          <HStack gap={3} align="center" wrap="wrap">
            <TextInput
              label="Filtrer les comptes par nom ou adresse email"
              isLabelHidden
              type="search"
              placeholder="Nom ou email"
              startIcon="search"
              hasClear
              width={260}
              value={query}
              onChange={(value) => setQuery(value)}
            />
            <Text color="secondary">{`${visibleAccounts.length} sur ${accounts.length}`}</Text>
          </HStack>
          <SegmentedControl label="Affichage" value={view} onChange={(value) => setView(value === 'cards' ? 'cards' : 'table')} size="sm">
            <SegmentedControlItem value="table" label="Tableau" />
            <SegmentedControlItem value="cards" label="Cartes" />
          </SegmentedControl>
        </HStack>

        {view === 'cards' ? (
          visibleAccounts.length === 0 ? (
            <EmptyState title={emptyMessage} isCompact />
          ) : (
            <Grid columns={{ minWidth: 280, max: 3 }} gap={5} aria-label="Comptes utilisateurs">
              {visibleAccounts.map((account) => (
                <Card key={account.id} variant="default" elevation="none" padding={5}>
                  <VStack gap={3}>
                    <HStack gap={3} align="center">
                      <Avatar name={account.displayName} size="sm" tooltip={false} />
                      <VStack gap={0}>
                        <Heading level={3}>{account.displayName}</Heading>
                        <Text size="sm" color="secondary">
                          {account.email}
                        </Text>
                      </VStack>
                    </HStack>
                    {account.isAdmin && <Badge variant="neutral" label="Administrateur" />}
                    <Grid columns={2} gap={3}>
                      <VStack gap={0}>
                        <Text size="sm" color="secondary">Créé le</Text>
                        <Text size="sm">{account.createdAt.slice(0, 10)}</Text>
                      </VStack>
                      <VStack gap={0}>
                        <Text size="sm" color="secondary">Dernière connexion</Text>
                        <Text size="sm">{account.lastLoginAt ? account.lastLoginAt.slice(0, 10) : 'Jamais'}</Text>
                      </VStack>
                      <VStack gap={0}>
                        <Text size="sm" color="secondary">Candidatures</Text>
                        <Text size="sm">{String(account.applications)}</Text>
                      </VStack>
                      <VStack gap={0}>
                        <Text size="sm" color="secondary">Documents</Text>
                        <Text size="sm">{String(account.documents)}</Text>
                      </VStack>
                    </Grid>
                    <HStack gap={2} align="center" justify="between" wrap="wrap">
                      <Button variant="secondary" isIconOnly label={`Voir ${account.displayName}`} icon={<Eye aria-hidden="true" />} onClick={() => setSelectedAccount(account)} />
                      {accountActions(account)}
                    </HStack>
                  </VStack>
                </Card>
              ))}
            </Grid>
          )
        ) : (
          <Table
            data={tableRows}
            idKey="id"
            density="balanced"
            hasHover
            emptyState={<EmptyState title={emptyMessage} isCompact />}
            columns={[
              {
                key: 'displayName',
                header: 'Compte',
                width: proportional(4, { minWidth: 260 }),
                renderCell: (account) => (
                  <HStack gap={3} align="center">
                    <Avatar name={account.displayName} size="md" tooltip={false} />
                    <VStack gap={0}>
                      <HStack gap={2} align="center" wrap="wrap">
                        <Text weight="semibold">{account.displayName}</Text>
                        {account.isAdmin && <Badge variant="neutral" label="Administrateur" />}
                      </HStack>
                      <Text size="sm" color="secondary" hasTruncateTooltip>
                        {account.email}
                      </Text>
                    </VStack>
                  </HStack>
                ),
              },
              { key: 'createdAt', header: 'Créé le', width: pixel(120), renderCell: (account) => account.createdAt.slice(0, 10) },
              { key: 'lastLoginAt', header: 'Dernière connexion', width: pixel(150), renderCell: (account) => (account.lastLoginAt ? account.lastLoginAt.slice(0, 10) : 'Jamais') },
              { key: 'applications', header: 'Candidatures', align: 'end', width: pixel(130), renderCell: (account) => String(account.applications) },
              { key: 'documents', header: 'Documents', align: 'end', width: pixel(110), renderCell: (account) => String(account.documents) },
              {
                key: 'id',
                header: 'Actions',
                width: pixel(190),
                align: 'end',
                renderCell: (account) => (
                  <HStack gap={2} align="start" justify="end" wrap="wrap">
                    <Button variant="ghost" isIconOnly label={`Voir ${account.displayName}`} icon={<Eye aria-hidden="true" />} onClick={() => setSelectedAccount(account)} />
                    {accountActions(account)}
                  </HStack>
                ),
              },
            ]}
          />
        )}

        <Drawer isOpen={createOpen} onOpenChange={setCreateOpen} label="Créer un compte" purpose="form" padding={6}>
          <form onSubmit={create} noValidate aria-label="Créer un compte">
            <VStack gap={5}>
              <VStack gap={1}>
                <Heading level={2}>Créer un compte</Heading>
                <Text color="secondary">Pas d’inscription publique : le compte est créé par un administrateur.</Text>
              </VStack>
              <TextInput
                label="Adresse email (obligatoire)"
                type="email"
                isRequired
                value={form.email}
                status={errors.email ? { type: 'error', message: errors.email } : undefined}
                onChange={(value) => setForm({ ...form, email: value })}
              />
              <TextInput
                label="Nom affiché (obligatoire)"
                isRequired
                value={form.displayName}
                status={errors.displayName ? { type: 'error', message: errors.displayName } : undefined}
                onChange={(value) => setForm({ ...form, displayName: value })}
              />
              <TextInput
                label={`Mot de passe initial (${MIN_PASSWORD} caractères minimum)`}
                type="password"
                autoComplete="new-password"
                isRequired
                value={form.password}
                status={errors.password ? { type: 'error', message: errors.password } : undefined}
                onChange={(value) => setForm({ ...form, password: value })}
              />
              <HStack gap={2} align="center">
                <Button type="submit" variant="primary" label="Créer le compte" />
                <Button type="button" variant="secondary" label="Annuler" onClick={() => setCreateOpen(false)} />
              </HStack>
            </VStack>
          </form>
        </Drawer>

        <Drawer
          isOpen={selectedAccount !== null}
          onOpenChange={(open) => {
            if (!open) setSelectedAccount(null);
          }}
          label={selectedAccount?.displayName ?? 'Compte'}
          padding={6}
        >
          {selectedAccount && (
            <VStack gap={4}>
              <VStack gap={1}>
                <Heading level={2}>{selectedAccount.displayName}</Heading>
                <Text color="secondary">{selectedAccount.email}</Text>
              </VStack>
              <VStack gap={3}>
                {[
                  { label: 'Rôle', value: selectedAccount.isAdmin ? 'Administrateur' : 'Utilisateur' },
                  { label: 'Créé le', value: selectedAccount.createdAt.slice(0, 10) },
                  { label: 'Dernière connexion', value: selectedAccount.lastLoginAt ? selectedAccount.lastLoginAt.slice(0, 10) : 'Jamais' },
                  { label: 'Candidatures', value: String(selectedAccount.applications) },
                  { label: 'Documents', value: String(selectedAccount.documents) },
                ].map((item) => (
                  <HStack key={item.label} gap={4} justify="between" align="center">
                    <Text color="secondary">{item.label}</Text>
                    <Text weight="semibold">{item.value}</Text>
                  </HStack>
                ))}
              </VStack>
            </VStack>
          )}
        </Drawer>
      </VStack>
    </section>
  );
}
