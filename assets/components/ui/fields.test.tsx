import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MultiSelector, Selector } from './fields';

const options = [
  { value: '1', label: 'Alice Martin' },
  { value: '2', label: 'Bob Durand' },
];

describe('MultiSelector', () => {
  it('affiche les valeurs choisies en tags', () => {
    render(<MultiSelector label="Contacts impliqués" options={options} value={['2']} onChange={vi.fn()} />);

    expect(screen.getByRole('group', { name: 'Contacts impliqués' })).toHaveTextContent('Bob Durand');
    expect(screen.queryByText('Alice Martin', { selector: 'span.rounded-full' })).toBeNull();
  });

  it('ajoute ou retire une valeur au cochage', async () => {
    const onChange = vi.fn();
    render(<MultiSelector label="Contacts impliqués" options={options} value={['2']} onChange={onChange} />);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Alice Martin' }));
    expect(onChange).toHaveBeenLastCalledWith(['2', '1']);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Bob Durand' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('filtre les options d’une liste à choix unique, sans tenir compte des accents', async () => {
    render(<Selector label="Priorité" options={[{ value: 'h', label: 'Élevée' }, { value: 'n', label: 'Normale' }]} value={null} onChange={vi.fn()} />);

    await userEvent.type(screen.getByRole('searchbox', { name: 'Rechercher dans priorité' }), 'elev');

    expect(screen.getByRole('radio', { name: 'Élevée' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Normale' })).toBeNull();
  });
});
