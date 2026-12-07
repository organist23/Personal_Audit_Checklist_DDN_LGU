import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { dashboardNames, type CountKey } from '../../../data/dashboard';
import { useSession } from '../../../data/DbProvider';
import { formatDate } from '../../../time';
import { countLabel } from '../../../ui/counts';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

type Row = Awaited<ReturnType<typeof dashboardNames>>[number];

export default function Names() {
  const { db } = useSession();
  const p = useLocalSearchParams<{ date: string; key: CountKey | 'ALL'; officeId?: string; statusId?: string }>();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dashboardNames(db, p.date, p.key, {
      officeId: p.officeId ? Number(p.officeId) : undefined,
      statusId: p.statusId ? Number(p.statusId) : undefined,
    })
      .then(setRows)
      .catch(() => setError('Could not load the names.'));
  }, [db, p.date, p.key, p.officeId, p.statusId]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.background }}>
      <Stack.Screen options={{ title: `${p.key === 'ALL' ? 'All Employees' : countLabel(p.key)} · ${formatDate(p.date)}` }} />
      {!!error && <Text style={[ui.error, { padding: theme.space[4] }]} accessibilityLiveRegion="polite">{error}</Text>}
      {!rows && !error && <ActivityIndicator style={{ marginTop: theme.space[5] }} color={theme.color.accent} accessibilityLabel="Loading" />}
      {rows && (
        <FlatList
          data={rows}
          keyExtractor={(r, i) => `${r.office}-${i}`}
          contentContainerStyle={{ padding: theme.space[3] }}
          ListEmptyComponent={<Text style={styles.empty}>No Employees.</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.small}>
                {`${item.office} · ${item.status}`}
                {p.key === 'ALL' && ` · ${countLabel(item.mark ?? 'UNMARKED')}${item.mark === 'P' && item.late ? ` · ${item.late === 'LATE' ? 'Late' : 'UT'}` : ''}`}
              </Text>
              {!!item.remarks && <Text style={styles.remarks}>{item.remarks}</Text>}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.color.card, borderWidth: 1, borderColor: theme.color.border, borderRadius: theme.radius.md, padding: theme.space[3], marginBottom: theme.space[2] },
  name: { fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
  small: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground, marginTop: 2 },
  remarks: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.secondary, marginTop: theme.space[1] },
  empty: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.mutedForeground, textAlign: 'center', marginTop: theme.space[5] },
});
