import { Activity, Crosshair, Flame, Zap } from 'lucide-react';
import { HudCard } from '@ui/components/HudCard';
import { useEra } from '@ui/context/EraContext';

export function CombatPage() {
  const { era, eraMeta } = useEra();

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">Friday Night Firefight · {eraMeta.shortLabel}</p>
          <h1 className="page-title">Combate &amp; Encontros</h1>
          <p className="page-subtitle">
            Rastreador leve de iniciativa, dano, ablação de SP, ferimentos críticos e condições
            ativas para a mesa de jogo.
          </p>
        </div>
      </div>

      <div className="hud-grid">
        <HudCard
          title="Fila de Iniciativa"
          badge="REF + 1d10"
          icon={<Zap size={18} aria-hidden="true" />}
        >
          Ordenação automática de jogadores e Mooks/NPCs, com destaque para ações de{' '}
          {era === '2070s' ? 'Experimental Sandevistan pulando para o topo da fila.' : 'combate.'}
        </HudCard>

        <HudCard
          title="HP, Armadura & Ablação"
          badge="Auto SP"
          icon={<Activity size={18} aria-hidden="true" />}
        >
          Cálculo automático de dano em Cabeça/Corpo, tiros mirados (x2), armas Tech carregadas
          (metade da SP) e redução automática de Stopping Power.
        </HudCard>

        <HudCard
          title="Ferimentos Críticos"
          badge="Duplo 6"
          icon={<Flame size={18} aria-hidden="true" />}
        >
          Detecção automática em rolagens de dano com aplicação de penalidades e controle de Quick
          Fix vs Treatment.
        </HudCard>

        <HudCard
          title="Quickhacks & NET"
          badge={era === '2070s' ? '2070s Ativo' : 'Core 2045'}
          icon={<Crosshair size={18} aria-hidden="true" />}
        >
          Acompanhamento de efeitos ativos com contagem regressiva de rounds para Overheat, Short
          Circuit, Slow e ações de Netrunning.
        </HudCard>
      </div>
    </section>
  );
}
