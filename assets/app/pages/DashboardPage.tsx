/** Tableau de bord : indicateurs réels en phase 3. Affiché ici pour la navigation. */
export function DashboardPage({ displayName }: { displayName: string }) {
  return (
    <section aria-labelledby="titre-tableau">
      <h1 id="titre-tableau">Tableau de bord</h1>
      <p>Bonjour {displayName}. Les indicateurs arrivent en phase 3 ; en attendant, gérez vos candidatures depuis le menu.</p>
    </section>
  );
}
