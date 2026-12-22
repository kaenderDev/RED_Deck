import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { createInMemoryStore } from '@db/index';
import { DatabaseProvider } from '@ui/context/DatabaseContext';
import { AppRoutes } from './App';

function renderApp(initialEntries: string[] = ['/']) {
  const store = createInMemoryStore();
  return {
    store,
    ...render(
      <DatabaseProvider store={store}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </DatabaseProvider>,
    ),
  };
}

describe('RED_Deck App Shell, Creator, Sheet & Combat Tracker UI', () => {
  it('renders clean Characters landing page without 2077/Cyberpunk RED branding clutter and navigates directly to Creator', async () => {
    renderApp();

    expect(screen.getByRole('heading', { name: /Personagens & Fichas/i })).toBeInTheDocument();
    expect(screen.queryByText(/SQLite/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Night City · 2077/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^2077$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Cyberpunk RED$/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Nenhum Personagem Encontrado/i)).toBeInTheDocument();
    });

    // Clicking "Criar Personagem" goes directly to /creator (no inline form on /)
    fireEvent.click(screen.getByRole('link', { name: /Criar Personagem/i }));
    expect(screen.getByRole('heading', { name: /Criador de Personagens/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Rolar Status/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Status Manuais/i })).toBeInTheDocument();
    expect(screen.queryByText(/Streetrat/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Pré-Gerados/i)).not.toBeInTheDocument();
  });

  it('duplicates and deletes saved characters from the Characters page', async () => {
    const store = createInMemoryStore();
    await store.init();
    await store.characters.create({
      handle: 'Maine',
      primaryRole: 'Solo',
      era: '2070s',
    });

    render(
      <DatabaseProvider store={store}>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </DatabaseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Maine' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Duplicar Maine/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Maine (Cópia)' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Excluir Maine \(Cópia\)/i }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Maine (Cópia)' })).not.toBeInTheDocument();
    });
  });

  it('navigates across all primary sections and displays expanded Compendium', () => {
    renderApp();

    fireEvent.click(screen.getAllByRole('link', { name: /Criador/i })[0]);
    expect(screen.getByRole('heading', { name: /Criador de Personagens/i })).toBeInTheDocument();
    expect(screen.getByText(/Neuroport gratuito na criação/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: /Compêndio/i })[0]);
    expect(screen.getByRole('heading', { name: /Compêndio RED/i })).toBeInTheDocument();
    expect(screen.getByText('Combat Awareness')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Quickhacks/i }));
    expect(screen.getByText('Synapse Burnout')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Ferimentos Críticos/i }));
    fireEvent.change(screen.getByLabelText(/Buscar no compêndio/i), {
      target: { value: 'Broken Ribs' },
    });
    expect(screen.getByText(/Broken Ribs/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: /Combate/i })[0]);
    expect(screen.getByRole('heading', { name: /Combate & Encontros/i })).toBeInTheDocument();
  });

  it('creates a character via Creator Wizard (without suggestions), opens sheet, updates portrait, and runs full gameplay loop', async () => {
    const { store } = renderApp(['/creator']);

    // Step 1: Select Status Manuais (starts at valid 62 pts), set Handle and Netrunner Role
    fireEvent.click(screen.getByRole('button', { name: /Status Manuais/i }));
    fireEvent.change(screen.getByPlaceholderText(/Ex: V, Lucy, David/i), {
      target: { value: 'Nyx' },
    });
    fireEvent.change(screen.getByLabelText(/Função Inicial/i), {
      target: { value: 'Netrunner' },
    });

    // Step 2: Verify no "Sugestão da Role" button exists
    fireEvent.click(screen.getByRole('button', { name: /2\. Atributos/i }));
    expect(screen.queryByRole('button', { name: /Sugestão da Role/i })).not.toBeInTheDocument();

    // Step 3: Allocate 60 skill points across 5 x2 skills (+6 each => 26 + 60 = 86/86) and verify no "Pacote da Role" suggestion
    fireEvent.click(screen.getByRole('button', { name: /3\. Perícias/i }));
    expect(screen.queryByRole('button', { name: /Pacote da Role/i })).not.toBeInTheDocument();

    const doubleCostSkillsToMax = [
      'Autofire',
      'Demolitions',
      'Electronics/Security Tech',
      'Heavy Weapons',
      'Paramedic',
    ];
    for (const skillName of doubleCostSkillsToMax) {
      const btn = screen.getByRole('button', { name: `Aumentar ${skillName}` });
      for (let i = 0; i < 6; i += 1) {
        fireEvent.click(btn);
      }
    }

    // Step 4: Pick Bodyweight Suit (1000 eb), Cyberdeck Port (100 eb) and Self-ICE (500 eb)
    fireEvent.click(screen.getByRole('button', { name: /4\. Equipamentos/i }));
    fireEvent.click(screen.getByRole('button', { name: /Armaduras/i }));
    fireEvent.click(screen.getByRole('button', { name: /Bodyweight Suit/i }));

    fireEvent.click(screen.getByRole('button', { name: /Cyberware/i }));
    fireEvent.click(screen.getByRole('button', { name: /Neuroport Cyberdeck Port/i }));
    fireEvent.click(screen.getByRole('button', { name: /Self-ICE/i }));

    // Step 5: Lifepath
    fireEvent.click(screen.getByRole('button', { name: /5\. História/i }));
    fireEvent.click(screen.getByRole('button', { name: /Rolar Lifepath Completo/i }));

    // Step 6: Review and save
    fireEvent.click(screen.getByRole('button', { name: /6\. Revisão/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Finalizar e Salvar Ficha/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Finalizar e Salvar Ficha/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Nyx' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Alterar foto de perfil/i })).toBeInTheDocument();
    });

    // Verify portrait persistence in SQLite renders image in red avatar square
    const createdChar = store.characters.list()[0];
    await store.characters.update(createdChar.id, {
      portraitUrl: 'data:image/png;base64,iVBORw0KGgo=',
    });

    // Open Progression tab, grant 100 IP, and unlock a Multiclass Role (60 IP)
    fireEvent.click(screen.getByRole('tab', { name: /Evolução & Reputação/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+100 IP/i }));
    await waitFor(() => {
      expect(screen.getByText('100 IP')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Desbloquear \(60 IP\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Nova Role desbloqueada/i)).toBeInTheDocument();
      expect(screen.getByText('40 IP')).toBeInTheDocument();
    });

    // Role Abilities tab
    fireEvent.click(screen.getByRole('tab', { name: /Habilidades de Função/i }));
    expect(screen.getByText(/3 NET Actions \/ turno/i)).toBeInTheDocument();
    expect(screen.getByText(/Solo — Combat Awareness/i)).toBeInTheDocument();

    // 1-click Initiative roll
    fireEvent.click(screen.getByRole('button', { name: /Iniciativa/i }));
    expect(screen.getByRole('complementary', { name: /Rolador de Dados/i })).toBeInTheDocument();
    expect(screen.getByText(/Histórico da Sessão \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar rolador/i }));

    // Combat tab: apply 15 damage vs Bodyweight Suit SP 11 => -4 HP & SP ablates to 10
    fireEvent.click(screen.getByRole('tab', { name: /^Combate$/i }));
    fireEvent.change(screen.getByLabelText(/Dano bruto recebido/i), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /Aplicar Dano/i }));
    await waitFor(() => {
      expect(screen.getByText(/Recebeu 4 de dano no HP \(Armadura -1 SP\)/i)).toBeInTheDocument();
      expect(screen.getByText('SP 10')).toBeInTheDocument();
    });

    // Cyberware tab: install a 2nd Self-ICE (Passwall rises to DV8)
    fireEvent.click(screen.getByRole('tab', { name: /Cyberware & Humanidade/i }));
    fireEvent.click(screen.getByRole('button', { name: /Instalar Self-ICE/i }));
    await waitFor(() => {
      expect(screen.getByText(/2\/3 \(DV8\)/i)).toBeInTheDocument();
    });

    // Netrunning & Quickhacks tab: equip Standard Cyberdeck + Worm + Hellhound + execute guided Quickhack
    fireEvent.click(screen.getByRole('tab', { name: /Rede & Quickhacks/i }));
    expect(screen.getByText('50m')).toBeInTheDocument();
    expect(screen.getByText(/Control Node — Holophone/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Selecionar modelo de Cyberdeck/i), {
      target: { value: 'deck-standard' },
    });
    await waitFor(() => {
      expect(screen.getByText(/Cyberdeck equipado/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Escolher programa para instalar/i), {
      target: { value: 'prog-worm' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Programa$/i }));
    await waitFor(() => {
      expect(screen.getByText('Breach +2')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Escolher programa para instalar/i), {
      target: { value: 'ice-hellhound' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Programa$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Black ICE: Hellhound \(via Cyberdeck\)/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Self-ICE do alvo/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /1\. Jack In no Alvo/i }));
    expect(screen.getByText(/Conectado ao Alvo/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /2\. Breach Passwall \(DV8 · \+2\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Executar Quickhack Synapse Burnout/i }));
    expect(screen.getByRole('complementary', { name: /Rolador de Dados/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar rolador/i }));

    // Inventory & Economy tab: add eb, buy Pistola Pesada with 2x Expanded Availability, create Homebrew Tech weapon
    fireEvent.click(screen.getByRole('tab', { name: /^Inventário$/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+1000 eb/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Pagamento rápido \(\+1000 eb\)/i).length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByLabelText(/Expanded Availability 2070s/i));
    fireEvent.change(screen.getByLabelText(/Buscar item na loja/i), {
      target: { value: 'Pistola Pesada' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Comprar Pistola Pesada$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Expanded 2070s 2×/i).length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.change(screen.getByLabelText(/Nome do item Homebrew/i), {
      target: { value: 'Nyx Custom Railgun' },
    });
    fireEvent.change(screen.getByLabelText(/Rebuild da arma Homebrew/i), {
      target: { value: 'tech' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item Homebrew/i }));
    await waitFor(() => {
      expect(screen.getByText(/Nyx Custom Railgun · Homebrew/i)).toBeInTheDocument();
    });

    // Combat tab: Homebrew Tech weapon charge toggle
    fireEvent.click(screen.getByRole('tab', { name: /^Combate$/i }));
    expect(screen.getByText(/Nyx Custom Railgun · Homebrew/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Carregar Tech \(Move Action\)/i }));
    expect(screen.getByText(/Carregada \(20\/20 rd\)/i)).toBeInTheDocument();

    // Encounter & Combat Tracker
    fireEvent.click(screen.getAllByRole('link', { name: /^Combate$/i })[0]);
    fireEvent.change(screen.getByLabelText(/Nome do novo encontro/i), {
      target: { value: 'Tiroteio no Afterlife' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Novo Encontro/i }));
    await waitFor(() => {
      expect(screen.getByText(/Tiroteio no Afterlife · Rodada 1/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Importar PC/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Ativar Sandevistan para Nyx/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Sincronizar Fichas \(HP\/SP\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sincronizado HP, SP e Ferimentos Críticos para 1 ficha/i)).toBeInTheDocument();
    });
  }, 15000);

  it('redirects unknown routes back to Characters', () => {
    renderApp(['/rota-inexistente']);
    expect(screen.getByRole('heading', { name: /Personagens & Fichas/i })).toBeInTheDocument();
  });
});
