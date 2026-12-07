import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { ui } from '../ui/styles';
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
  // True while a Checklist screen has unsaved marks.
  unsaved: RefObject<boolean>;
};

const Ctx = createContext<Session | null>(null);

export function DbProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const unsaved = useRef(false);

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
    })().catch(() => setFailed(true));
  }, [load]);

  if (!db) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.background, padding: theme.space[4] }}>
        {failed ? (
          <Text style={[ui.error, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
            Could not open the app's data. Close the app and open it again.
          </Text>
        ) : (
          <ActivityIndicator color={theme.color.accent} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }
  return (
    <Ctx.Provider value={{ db, hasAdmin, admin, pendingCode, setPendingCode, refresh: () => load(db), unsaved }}>{children}</Ctx.Provider>
  );
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside DbProvider');
  return s;
}
