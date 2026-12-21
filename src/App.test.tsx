import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from './App';
import { EraProvider } from '@ui/context/EraContext';

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <EraProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </EraProvider>,
  );
}

describe('RED_Deck App Shell & Era System', () => {
  it('renders Characters landing page in 2045 era by default', () => {
    renderApp();

    expect(screen.getByRole('heading', { name: /Personagens & Fichas/i })).toBeInTheDocument();
    expect(document.documentElement.dataset.era).toBe('2045');
    expect(screen.getByRole('button', { name: /2045 RED/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('toggles between 2045 and 2070s Edgerunners visual themes and context', () => {
    renderApp(['/creator']);

    expect(screen.queryByText(/NEUROPORT FREE/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /2070s CEMK/i }));

    expect(document.documentElement.dataset.era).toBe('2070s');
    expect(screen.getByText(/NEUROPORT FREE/i)).toBeInTheDocument();
  });

  it('navigates across all primary sections', () => {
    renderApp();

    fireEvent.click(screen.getAllByRole('link', { name: /Criador/i })[0]);
    expect(screen.getByRole('heading', { name: /Criador de Personagens/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: /Compêndio/i })[0]);
    expect(screen.getByRole('heading', { name: /Compêndio RED/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: /Combate/i })[0]);
    expect(screen.getByRole('heading', { name: /Combate & Encontros/i })).toBeInTheDocument();
  });

  it('redirects unknown routes back to Characters', () => {
    renderApp(['/rota-inexistente']);

    expect(screen.getByRole('heading', { name: /Personagens & Fichas/i })).toBeInTheDocument();
  });
});
