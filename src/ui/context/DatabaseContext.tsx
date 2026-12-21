import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getDefaultStore, type DatabaseStatus, type RedDeckStore } from '@db/index';

interface DatabaseContextValue {
  store: RedDeckStore;
  status: DatabaseStatus;
  ready: boolean;
  error: string | null;
  revision: number;
  notifyMutation: () => void;
  importSqliteFile: (file: File) => Promise<void>;
  exportSqliteFile: () => void;
}

const DatabaseContext = createContext<DatabaseContextValue | undefined>(undefined);

interface DatabaseProviderProps {
  children: ReactNode;
  store?: RedDeckStore;
}

export function DatabaseProvider({ children, store: customStore }: DatabaseProviderProps) {
  const [store] = useState<RedDeckStore>(() => customStore ?? getDefaultStore());
  const [status, setStatus] = useState<DatabaseStatus>(() => store.getStatus());
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    store
      .init()
      .then(() => {
        if (!cancelled) {
          setStatus(store.getStatus());
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Não foi possível carregar suas fichas.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [store]);

  const notifyMutation = useCallback(() => {
    setStatus(store.getStatus());
    setRevision((prev) => prev + 1);
  }, [store]);

  const importSqliteFile = useCallback(
    async (file: File) => {
      const buffer = await file.arrayBuffer();
      await store.importSqliteBytes(new Uint8Array(buffer));
      notifyMutation();
    },
    [store, notifyMutation],
  );

  const exportSqliteFile = useCallback(() => {
    const bytes = store.exportSqliteBytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    anchor.href = url;
    anchor.download = `red-deck-${dateStamp}.sqlite`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [store]);

  return (
    <DatabaseContext.Provider
      value={{
        store,
        status,
        ready: status.ready,
        error,
        revision,
        notifyMutation,
        importSqliteFile,
        exportSqliteFile,
      }}
    >
      {children}
    </DatabaseContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDatabase(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useDatabase must be used inside DatabaseProvider');
  }
  return ctx;
}
