import { ERA_METADATA, type Era } from '@rules/index';
import { useEra } from '@ui/context/EraContext';

const ERAS: Era[] = ['2045', '2070s'];

export function EraToggle() {
  const { era, setEra } = useEra();

  return (
    <div className="era-toggle" role="group" aria-label="Selecionar Era da campanha">
      {ERAS.map((eraKey) => {
        const meta = ERA_METADATA[eraKey];
        const isActive = era === eraKey;
        return (
          <button
            key={eraKey}
            type="button"
            className="era-toggle-btn"
            aria-pressed={isActive}
            onClick={() => setEra(eraKey)}
            title={meta.subtitle}
          >
            {meta.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
