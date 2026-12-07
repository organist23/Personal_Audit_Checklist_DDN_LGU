import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { ui } from '../ui/styles';
import { theme } from '../ui/theme';
import { confirmRecoveryCode, currentAdmin, hasAnyAdmin, reissueRecoveryCode, type Admin } from './auth';
import type { Db } from './db';
import { migrate, seedIfEmpty } from './schema';

// A Recovery Code on screen. forName is set when the code belongs to another Admin.
export type PendingCode = { code: string; adminId: number; forName: string | null };

type Session = {
  db: Db;
  hasAdmin: boolean;
  admin: Admin | null;
  // Recovery Code to show once, held in memory only. Its hash is stored and flagged pending until confirmed.
  pendingCode: PendingCode | null;
  setPendingCode: (code: PendingCode) => void;
  confirmCode: () => Promise<void>;
  refresh: () => Promise<void>;
  // True while a Checklist screen has unsaved marks.
  unsaved: RefObject<boolean>;
};

const Ctx = createContext<Session | null>(null);

export function DbProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [pendingCode, setPending] = useState<PendingCode | null>(null);
  const pendingRef = useRef<PendingCode | null>(null);
  const [failed, setFailed] = useState(false);
  const unsaved = useRef(false);

  const setPendingCode = useCallback((code: PendingCode | null) => {
    pendingRef.current = code;
    setPending(code);
  }, []);

  const load = useCallback(
    async (d: Db) => {
      setHasAdmin(await hasAnyAdmin(d));
      const a = await currentAdmin(d);
      // The last code shown was never confirmed (the app was killed): it may be lost, so show a new one.
      if (a?.recoveryPending && !pendingRef.current) setPendingCode({ code: await reissueRecoveryCode(d, a.id), adminId: a.id, forName: null });
      setAdmin(a);
    },
    [setPendingCode],
  );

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
    <Ctx.Provider
      value={{
        db,
        hasAdmin,
        admin,
        pendingCode,
        setPendingCode,
        confirmCode: async () => {
          if (!pendingRef.current) return;
          await confirmRecoveryCode(db, pendingRef.current.adminId);
          setPendingCode(null);
        },
        refresh: () => load(db),
        unsaved,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside DbProvider');
  return s;
}
