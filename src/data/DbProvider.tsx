import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { theme } from '../ui/theme';
import { currentAdmin, hasAnyAdmin, type Admin } from './auth';
import type { Db } from './db';
import { migrate, seedIfEmpty } from './schema';

type Session = {
  db: Db;
  hasAdmin: boolean;
  admin: Admin | null;
  // Recovery Code to show once, held in memory only.
  pendingCode: string | null;
  setPendingCode: (code: string | null) => void;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);

export function DbProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [pendingCode, setPendingCode] = useState<string | null>(null);

  const load = useCallback(async (d: Db) => {
    setHasAdmin(await hasAnyAdmin(d));
    setAdmin(await currentAdmin(d));
  }, []);

  useEffect(() => {
    (async () => {
      const d = await openDatabaseAsync('audit.db');
      await migrate(d);
      await seedIfEmpty(d);
      await load(d);
      setDb(d);
    })();
  }, [load]);

  if (!db) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.background }}>
        <ActivityIndicator color={theme.color.accent} accessibilityLabel="Loading" />
      </View>
    );
  }
  return (
    <Ctx.Provider value={{ db, hasAdmin, admin, pendingCode, setPendingCode, refresh: () => load(db) }}>{children}</Ctx.Provider>
  );
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside DbProvider');
  return s;
}
