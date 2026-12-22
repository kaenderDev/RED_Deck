import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { createInMemoryStore } from '@db/index';
import { DatabaseProvider } from '@ui/context/DatabaseContext';
import { AppRoutes } from './App';

function renderApp(initialEntries: string[] = ['/']) {
  const store = createInMemoryStore();
  return render(
    <DatabaseProvider store={store}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </DatabaseProvider>,
  );
}

describe('RED_Deck App Shell & Characters UI (Night City 2077)', () => {
  it('renders Characters landing page with unified red 2077 interface and no developer jargon', async () => {
    renderApp();

    expect(screen.getByRole('heading', { name: /Personagens & Fichas/i })).toBeInTheDocument();
    expect(screen.queryByText(/SQLite/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sistema Online/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Nenhum Edgerunner Encontrado/i)).toBeInTheDocument();
    });
  });

  it('creates, duplicates, and deletes a 2077 character with Neuroport included', async () => {
    renderApp();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Novo Personagem/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Novo Personagem/i }));
    fireEvent.change(screen.getByPlaceholderText(/Ex: V, Lucy, David/i), {
      target: { value: 'Maine' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Criar Personagem/i }));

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

  it('navigates across all primary sections', () => {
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

  it('creates a full character via Creator Wizard, opens interactive sheet, spends IP and multiclasses', async () => {
    renderApp(['/creator']);

    // Load a 2077 pre-generated Netrunner ("Nyx")
    fireEvent.click(screen.getByRole('button', { name: /Pré-Gerados/i }));
    fireEvent.click(screen.getByRole('button', { name: /Nyx/i }));

    // Visit Lifepath step and roll full lifepath
    fireEvent.click(screen.getByRole('button', { name: /5\. Lifepath/i }));
    fireEvent.click(screen.getByRole('button', { name: /Rolar Lifepath Completo/i }));

    // Jump to Review step and save -> redirects straight to interactive sheet
    fireEvent.click(screen.getByRole('button', { name: /6\. Revisão/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Finalizar e Salvar Ficha/i })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Finalizar e Salvar Ficha/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Nyx' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Evolução & Reputação/i })).toBeInTheDocument();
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

    // Check Role Abilities tab displays Netrunner Interface (2077) + multiclassed Solo Combat Awareness
    fireEvent.click(screen.getByRole('tab', { name: /Habilidades de Role/i }));
    expect(screen.getByText(/3 NET Actions \/ turno/i)).toBeInTheDocument();
    expect(screen.getByText(/Solo — Combat Awareness/i)).toBeInTheDocument();

    // Trigger 1-click Initiative roll and verify Interlock Dice Roller opens with result
    fireEvent.click(screen.getByRole('button', { name: /Iniciativa/i }));
    expect(screen.getByRole('complementary', { name: /Rolador de Dados/i })).toBeInTheDocument();
    expect(screen.getByText(/Histórico da Sessão \(1\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar rolador/i }));

    // Open Combat tab, apply 15 damage against Bodyweight Suit SP 11 => -4 HP & SP ablates to 10
    fireEvent.click(screen.getByRole('tab', { name: /^Combate$/i }));
    fireEvent.change(screen.getByLabelText(/Dano bruto recebido/i), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /Aplicar Dano/i }));

    await waitFor(() => {
      expect(screen.getByText(/Recebeu 4 de dano no HP \(Armadura -1 SP\)/i)).toBeInTheDocument();
      expect(screen.getByText('SP 10')).toBeInTheDocument();
    });

    // Open Cyberware & Humanity tab and install a second Self-ICE (Passwall rises to DV8)
    fireEvent.click(screen.getByRole('tab', { name: /Cyberware & Humanidade/i }));
    fireEvent.click(screen.getByRole('button', { name: /Instalar Self-ICE/i }));

    await waitFor(() => {
      expect(screen.getByText(/2\/3 \(DV8\)/i)).toBeInTheDocument();
    });

    // Open Netrunning & Quickhacks tab, verify 50m range & Neuroport architecture, equip Cyberdeck + Worm, execute guided Quickhack flow
    fireEvent.click(screen.getByRole('tab', { name: /Rede & Quickhacks/i }));
    expect(screen.getByText('50m')).toBeInTheDocument();
    expect(screen.getByText(/Control Node — Holophone/i)).toBeInTheDocument();

    // Equip Standard Cyberdeck (7 slots) and install Worm (+2 Breach) + Hellhound (Black ICE -> added to Neuroport Architecture!)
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

    // Execute guided Quickhacking flow: Step 1 Jack In -> Step 2 Breach (2x Self-ICE DV8 with +2 Worm) -> Step 3 Synapse Burnout
    fireEvent.change(screen.getByLabelText(/Self-ICE do alvo/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /1\. Jack In no Alvo/i }));
    expect(screen.getByText(/Conectado ao Alvo/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /2\. Breach Passwall \(DV8 · \+2\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Executar Quickhack Synapse Burnout/i }));
    expect(screen.getByRole('complementary', { name: /Rolador de Dados/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar rolador/i }));

    // Open Inventory & Economy tab: add 1000 eb, enable Expanded Availability (2x), buy an item, create Homebrew Tech weapon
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

    // Verify Homebrew Tech weapon works in Combat tab with Charge toggle
    fireEvent.click(screen.getByRole('tab', { name: /^Combate$/i }));
    expect(screen.getByText(/Nyx Custom Railgun · Homebrew/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Carregar Tech \(Move Action\)/i }));
    expect(screen.getByText(/Carregada \(20\/20 rd\)/i)).toBeInTheDocument();

    // Navigate to Encounter & Combat Tracker, create encounter, import Nyx + Booster Ganger, apply damage, advance round, and sync HP/SP back to sheet
    fireEvent.click(screen.getAllByRole('link', { name: /^Combate$/i })[0]);
    expect(screen.getByRole('heading', { name: /Combate & Encontros/i })).toBeInTheDocument();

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

    fireEvent.click(screen.getByRole('button', { name: /\+ Adicionar NPC/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Ativar Sandevistan para Booster Ganger/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Rolar Iniciativa \(Todos\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Iniciativa \(REF \+ 1d10\) rolada/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Ativar Sandevistan para Nyx/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sandevistan ativado! Nyx saltou para o topo/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Sincronizar Fichas \(HP\/SP\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sincronizado HP, SP e Ferimentos Críticos para 1 ficha/i)).toBeInTheDocument();
    });
  });

  it('redirects unknown routes back to Characters', () => {
    renderApp(['/rota-inexistente']);

    expect(screen.getByRole('heading', { name: /Personagens & Fichas/i })).toBeInTheDocument();
  });
});
