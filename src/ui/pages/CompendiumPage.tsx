import { COMPENDIUM_CATEGORIES } from '@data/index';
import { BookOpen } from 'lucide-react';
import { HudCard } from '@ui/components/HudCard';
import { useEra } from '@ui/context/EraContext';

export function CompendiumPage() {
  const { eraMeta } = useEra();

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">Base de Referência · {eraMeta.shortLabel}</p>
          <h1 className="page-title">Compêndio RED</h1>
          <p className="page-subtitle">
            Catálogo pesquisável de regras, equipamentos, cyberware e quickhacks extraídos do Core
            Rulebook v1.22 e do Cyberpunk: Edgerunners Mission Kit.
          </p>
        </div>
      </div>

      <div className="hud-grid">
        {COMPENDIUM_CATEGORIES.map((category) => (
          <HudCard
            key={category.id}
            title={category.name}
            badge={category.eraSupport.join(' / ')}
            icon={<BookOpen size={17} aria-hidden="true" />}
          >
            {category.description}
          </HudCard>
        ))}
      </div>
    </section>
  );
}
