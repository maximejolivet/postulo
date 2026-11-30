import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '../components/Field';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { AdminAccount } from '../types';

const MIN_PASSWORD = 12;

/**
 * Back office (ROLE_ADMIN). Métadonnées des comptes seulement : aucun contenu de candidature,
 * note, document ou proposition n'est affiché (BR-01).
 */
export function AdminPage() {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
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

  return (
    <section aria-labelledby="titre-admin" className="grid gap-8">
      <header className="grid gap-1">
        <h1 id="titre-admin">Administration</h1>
        <p className="text-sm text-muted-foreground">Gestion des comptes. Les contenus personnels ne sont pas accessibles depuis cette page.</p>
      </header>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      )}

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Créer un compte</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} noValidate className="grid gap-4" aria-label="Créer un compte">
            <Field label="Adresse email (obligatoire)" error={errors.email}>
              {({ id, describedBy, invalid }) => <Input id={id} type="email" value={form.email} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </Field>
            <Field label="Nom affiché (obligatoire)" error={errors.displayName}>
              {({ id, describedBy, invalid }) => <Input id={id} value={form.displayName} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />}
            </Field>
            <Field label={`Mot de passe initial (${MIN_PASSWORD} caractères minimum)`} error={errors.password}>
              {({ id, describedBy, invalid }) => <Input id={id} type="password" autoComplete="new-password" value={form.password} aria-describedby={describedBy} aria-invalid={invalid} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
            </Field>
            <div>
              <Button type="submit">Créer le compte</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Table>
        <caption className="sr-only">Comptes utilisateurs</caption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Compte</TableHead>
            <TableHead scope="col">Créé le</TableHead>
            <TableHead scope="col">Dernière connexion</TableHead>
            <TableHead scope="col" className="text-right">Candidatures</TableHead>
            <TableHead scope="col" className="text-right">Documents</TableHead>
            <TableHead scope="col">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {accounts.map((account) => (
            <TableRow key={account.id}>
              <TableCell>
                <div className="grid gap-0.5">
                  <span className="font-medium">{account.displayName}</span>
                  <span className="text-sm text-muted-foreground">{account.email}</span>
                  {account.isAdmin && <Badge variant="neutral">Administrateur</Badge>}
                </div>
              </TableCell>
              <TableCell className="tabular-nums">{account.createdAt.slice(0, 10)}</TableCell>
              <TableCell className="tabular-nums">{account.lastLoginAt ? account.lastLoginAt.slice(0, 10) : 'Jamais'}</TableCell>
              <TableCell className="text-right tabular-nums">{account.applications}</TableCell>
              <TableCell className="text-right tabular-nums">{account.documents}</TableCell>
              <TableCell>
                <div className="grid justify-items-end gap-2">
                  {resetId === account.id ? (
                    <div className="flex flex-wrap items-end gap-2">
                      <Field label="Nouveau mot de passe">
                        {({ id, describedBy }) => <Input id={id} type="password" autoComplete="new-password" className="h-9 w-48" value={resetPassword} aria-describedby={describedBy} onChange={(e) => setResetPassword(e.target.value)} />}
                      </Field>
                      <Button size="sm" onClick={() => void reset(account.id)} disabled={resetPassword.length < MIN_PASSWORD}>
                        Enregistrer
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setResetId(null)}>
                        Annuler
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setResetId(account.id)} aria-label={`Réinitialiser le mot de passe de ${account.email}`}>
                      Réinitialiser le mot de passe
                    </Button>
                  )}
                  {deleteId === account.id ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span>Supprimer définitivement ce compte et ses fichiers ?</span>
                      <Button size="sm" variant="destructive" onClick={() => void remove(account.id)}>
                        Supprimer
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDeleteId(null)}>
                        Annuler
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setDeleteId(account.id)} aria-label={`Supprimer ${account.email}`}>
                      Supprimer
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
