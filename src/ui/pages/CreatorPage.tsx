import { Cpu, Layers, Sliders, Sparkles } from 'lucide-react';
import { SETTING_INFO } from '@rules/index';
import { HudCard } from '@ui/components/HudCard';

export function CreatorPage() {
  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">{SETTING_INFO.yearLabel}</p>
          <h1 className="page-title">Criador de Personagens</h1>
          <p className="page-subtitle">
            Monte seu Edgerunner passo a passo escolhendo um dos três métodos oficiais, já com
            Neuroport gratuito e regras de 2077 inclusas.
          </p>
        </div>
      </div>

      <div className="hud-banner">
        <div>
          <strong>Neuroport gratuito na criação:</strong> Todo personagem de 2077 já pode iniciar
          com seu <strong>Neuroport</strong> sem custo de eurobucks, sem perda de Humanidade e sem
          redução de Humanidade Máxima.
        </div>
        <span className="hud-badge">2077</span>
      </div>

      <div className="hud-grid">
        <HudCard
          title="Streetrat (Templates)"
          badge="Rápido"
          icon={<Sparkles size={18} aria-hidden="true" />}
        >
          Escolha sua Role e comece imediatamente com atributos, perícias, armas e equipamentos
          prontos para jogar em minutos.
        </HudCard>

        <HudCard
          title="Edgerunner (Fast & Dirty)"
          badge="Intermediário"
          icon={<Layers size={18} aria-hidden="true" />}
        >
          Role ou selecione nas tabelas oficiais por Role para combinar agilidade com personalização
          de atributos e perícias.
        </HudCard>

        <HudCard
          title="Complete Package"
          badge="Customizado"
          icon={<Sliders size={18} aria-hidden="true" />}
        >
          Controle total com 62 pontos de STAT (2–8), 86 pontos de Perícia (máx. 6), 2.550 eb para
          equipamentos e 800 eb exclusivos para estilo e roupas.
        </HudCard>

        <HudCard
          title="Lifepath & Pré-Gerados"
          badge="Histórico"
          icon={<Cpu size={18} aria-hidden="true" />}
        >
          Geração interativa do passado do personagem, relações de Night City e fichas prontas para
          começar a sessão na hora.
        </HudCard>
      </div>
    </section>
  );
}
