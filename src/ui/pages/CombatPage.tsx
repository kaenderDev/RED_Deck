import { Activity, Crosshair, Flame, Zap } from 'lucide-react';
import { SETTING_INFO } from '@rules/index';
import { HudCard } from '@ui/components/HudCard';

export function CombatPage() {
  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">Friday Night Firefight · {SETTING_INFO.yearLabel}</p>
          <h1 className="page-title">Combate &amp; Encontros</h1>
          <p className="page-subtitle">
            Acompanhe ordem de iniciativa, vida, ablação de armadura, ferimentos críticos e efeitos
            ativos durante os tiroteios da mesa.
          </p>
        </div>
      </div>

      <div className="hud-grid">
        <HudCard
          title="Fila de Iniciativa"
          badge="REF + 1d10"
          icon={<Zap size={18} aria-hidden="true" />}
        >
          Ordenação automática de jogadores e inimigos, com atalho para ativação de Sandevistan
          saltando direto para o topo da iniciativa.
        </HudCard>

        <HudCard
          title="HP, Armadura & Ablação"
          badge="Dano & SP"
          icon={<Activity size={18} aria-hidden="true" />}
        >
          Cálculo automático de dano em Cabeça ou Corpo, tiros mirados (x2), armas Tech carregadas
          (metade da SP) e desgaste automático de armadura.
        </HudCard>

        <HudCard
          title="Ferimentos Críticos"
          badge="Duplo 6"
          icon={<Flame size={18} aria-hidden="true" />}
        >
          Detecção automática em rolagens de dano com aplicação de penalidades e controle de
          estabilização, Quick Fix e tratamento definitivo.
        </HudCard>

        <HudCard
          title="Quickhacks & A Rede"
          badge="Netrunning"
          icon={<Crosshair size={18} aria-hidden="true" />}
        >
          Controle de Quickhacks ativos com contagem de turnos para Overheat, Short Circuit, Slow e
          invasões de Neuroport.
        </HudCard>
      </div>
    </section>
  );
}
