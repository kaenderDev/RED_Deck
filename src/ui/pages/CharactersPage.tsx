import { Cpu, Database, Plus, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HudCard } from '@ui/components/HudCard';
import { useEra } from '@ui/context/EraContext';

export function CharactersPage() {
  const { era, eraMeta } = useEra();

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">{eraMeta.subtitle}</p>
          <h1 className="page-title">Personagens &amp; Fichas</h1>
          <p className="page-subtitle">
            Gerencie seus Edgerunners, organize campanhas em pastas e acompanhe HP, armadura,
            cyberware e humanidade em tempo real.
          </p>
        </div>

        <Link to="/creator" className="btn-primary">
          <Plus size={16} aria-hidden="true" />
          Novo Personagem
        </Link>
      </div>

      <div className="hud-banner">
        <div>
          <strong>Era Ativa: {eraMeta.label}.</strong>{' '}
          {era === '2070s'
            ? 'Modo Edgerunners ativado: suporte a Neuroport gratuito na criação, Quickhacking e armas Power/Smart/Tech.'
            : 'Modo clássico 2045 ativado: regras do Cyberpunk RED Core Rulebook v1.22.'}
        </div>
        <span className="hud-badge">{eraMeta.badge}</span>
      </div>

      <div className="hud-grid">
        <HudCard
          title="Nenhum Edgerunner Salvo"
          badge="Issue #2"
          icon={<Database size={18} aria-hidden="true" />}
        >
          A camada de persistência leve em SQLite no navegador será conectada na próxima etapa para
          armazenar fichas, pastas e exportar arquivos <code>.sqlite</code> ou <code>.json</code>{' '}
          para a mesa.
        </HudCard>

        <HudCard
          title="Motor Interlock Pronto"
          badge="Issue #3"
          icon={<Shield size={18} aria-hidden="true" />}
        >
          STATs, HP derivado, estados de ferimento (Seriously/Mortally Wounded), ablação de SP e
          cálculo automático de Humanidade e EMP efetivo.
        </HudCard>

        <HudCard
          title="Suporte Edgerunners 2070s"
          badge="DLC CEMK"
          icon={<Cpu size={18} aria-hidden="true" />}
        >
          Alterne entre 2045 e 2070s no topo a qualquer momento para visualizar a identidade visual
          da DLC Edgerunners Mission Kit.
        </HudCard>
      </div>
    </section>
  );
}
