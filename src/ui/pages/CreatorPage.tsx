import { Cpu, Layers, Sliders, Sparkles } from 'lucide-react';
import { HudCard } from '@ui/components/HudCard';
import { useEra } from '@ui/context/EraContext';

export function CreatorPage() {
  const { era, eraMeta } = useEra();

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">Wizard de Criação · {eraMeta.shortLabel}</p>
          <h1 className="page-title">Criador de Personagens</h1>
          <p className="page-subtitle">
            Fluxo guiado passo a passo com os três métodos oficiais do livro básico e suporte nativo
            às regras da DLC Edgerunners (2070s).
          </p>
        </div>
      </div>

      {era === '2070s' && (
        <div className="hud-banner">
          <div>
            <strong>Regra 2070s (CEMK):</strong> Todo personagem criado na era Edgerunners pode
            instalar o <strong>Neuroport gratuitamente</strong> (0 eb, 0 Perda de Humanidade e sem
            redução de Humanidade Máxima).
          </div>
          <span className="hud-badge">NEUROPORT FREE</span>
        </div>
      )}

      <div className="hud-grid">
        <HudCard
          title="Streetrat (Templates)"
          badge="Rápido"
          icon={<Sparkles size={18} aria-hidden="true" />}
        >
          Escolha sua Role e comece imediatamente com STATs, Skills, armas e equipamentos prontos
          para jogar em minutos.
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
          Controle total com 62 pontos de STAT (2–8), 86 pontos de Skill (máx. 6), 2.550 eb de gear
          e 800 eb exclusivos de fashion.
        </HudCard>

        <HudCard
          title="Lifepath & Pré-Gerados"
          badge="Core + CEMK"
          icon={<Cpu size={18} aria-hidden="true" />}
        >
          Geração interativa de Lifepath Geral, por Role, tabelas de Friends/Enemies 2070s e
          personagens prontos do Mission Kit.
        </HudCard>
      </div>
    </section>
  );
}
