import { describe, expect, it } from 'vitest';
import { fillTemplate } from './message-template';

describe('fillTemplate', () => {
  it('remplace les variables par les valeurs fournies', () => {
    const filled = fillTemplate('Bonjour {interlocuteur}, je reviens vers {entreprise} pour {poste}.', {
      interlocuteur: 'Claire',
      entreprise: 'Acme',
      poste: 'Dev Symfony',
    });

    expect(filled).toEqual({ text: 'Bonjour Claire, je reviens vers Acme pour Dev Symfony.', missing: [] });
  });

  it('garde la variable visible et la signale quand sa valeur manque', () => {
    const filled = fillTemplate('Bonjour {interlocuteur}, {entreprise}.', { entreprise: '  ', interlocuteur: null });

    expect(filled.text).toBe('Bonjour {interlocuteur}, {entreprise}.');
    expect(filled.missing).toEqual(['interlocuteur', 'entreprise']);
  });

  it('laisse intactes les accolades qui ne sont pas des variables connues', () => {
    const filled = fillTemplate('Code {inconnu} et {poste}', { poste: 'Dev' });

    expect(filled).toEqual({ text: 'Code {inconnu} et Dev', missing: [] });
  });

  it('signale une variable utilisée plusieurs fois une seule fois', () => {
    const filled = fillTemplate('{poste} / {poste}', {});

    expect(filled.missing).toEqual(['poste']);
  });
});
