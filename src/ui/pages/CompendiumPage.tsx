import { COMPENDIUM_CATEGORIES } from '@data/index';
import { BookOpen } from 'lucide-react';
import { SETTING_INFO } from '@rules/index';
import { HudCard } from '@ui/components/HudCard';

export function CompendiumPage() {
  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">{SETTING_INFO.yearLabel}</p>
          <h1 className="page-title">Compêndio RED</h1>
          <p className="page-subtitle">
            Consulte rapidamente Roles, perícias, armas Power/Smart/Tech, cyberware, Neuroport,
            Quickhacks e tabelas de ferimentos críticos.
          </p>
        </div>
      </div>

      <div className="hud-grid">
        {COMPENDIUM_CATEGORIES.map((category) => (
          <HudCard
            key={category.id}
            title={category.name}
            badge={category.tag}
            icon={<BookOpen size={17} aria-hidden="true" />}
          >
            {category.description}
          </HudCard>
        ))}
      </div>
    </section>
  );
}
