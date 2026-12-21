import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_ERA, ERA_METADATA, type Era, type EraMeta } from '@rules/index';

const ERA_STORAGE_KEY = 'red_deck_active_era';

interface EraContextValue {
  era: Era;
  eraMeta: EraMeta;
  setEra: (nextEra: Era) => void;
  toggleEra: () => void;
}

const EraContext = createContext<EraContextValue | undefined>(undefined);

function getInitialEra(): Era {
  try {
    const saved = window.localStorage.getItem(ERA_STORAGE_KEY);
    if (saved === '2045' || saved === '2070s') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return DEFAULT_ERA;
}

export function EraProvider({ children }: { children: ReactNode }) {
  const [era, setEraState] = useState<Era>(getInitialEra);

  useEffect(() => {
    document.documentElement.dataset.era = era;
    try {
      window.localStorage.setItem(ERA_STORAGE_KEY, era);
    } catch {
      // Ignore storage write errors
    }
  }, [era]);

  const setEra = (nextEra: Era) => setEraState(nextEra);
  const toggleEra = () => setEraState((prev) => (prev === '2045' ? '2070s' : '2045'));

  return (
    <EraContext.Provider
      value={{
        era,
        eraMeta: ERA_METADATA[era],
        setEra,
        toggleEra,
      }}
    >
      {children}
    </EraContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useEra(): EraContextValue {
  const ctx = useContext(EraContext);
  if (!ctx) {
    throw new Error('useEra must be used inside EraProvider');
  }
  return ctx;
}
