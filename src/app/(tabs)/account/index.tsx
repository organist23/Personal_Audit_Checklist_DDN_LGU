import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { listAdmins, logout, setArchived } from '../../../data/auth';
import { useSession } from '../../../data/DbProvider';
import { Button } from '../../../ui/Button';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

type Row = Awaited<ReturnType<typeof listAdmins>>[number];

export default function Account() {
  const { db, admin, refresh, unsaved } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [others, setOthers] = useState<Row[] | null>(null);
  const [archiving, setArchiving] = useState<number | null>(null);
  const running = useRef(false);

  const load = useCallback(
    () =>
      listAdmins(db)
        .then((rows) => setOthers(rows.filter((r) => r.id !== admin?.id)))
        .catch(() => setError('Could not load the Admins.')),
    [db, admin?.id],
  );
  useFocusEffect(
    useCallback(() => {
      setError('');
      load();
    }, [load]),
  );

  async function doLogout() {
    setBusy(true);
    setError('');
    try {
      await logout(db);
      await refresh();
    } catch {
      setError('Could not log out. Try again.');
      setBusy(false);
    }
  }

  // Logging out removes the tabs, which skips the Checklist's own "Discard changes?" guard.
  function confirmLogout() {
    if (!unsaved.current) return doLogout();
    Alert.alert('Discard changes?', 'Marks you have not saved will be lost.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: doLogout },
    ]);
  }

  async function archive(a: Row, archived: boolean) {
    if (running.current) return;
    running.current = true;
    setArchiving(a.id);
    setError('');
    try {
      const r = await setArchived(db, a.id, archived);
      if (!r.ok) setError(r.error);
      await load();
    } catch {
      setError('Could not save. Try again.');
    } finally {
      running.current = false;
      setArchiving(null);
    }
  }

  function confirmArchive(a: Row) {
    const [title, message, action] = a.archived
      ? [`Restore ${a.fullName}?`, 'They can log in again.', 'Restore']
      : [`Archive ${a.fullName}?`, 'They can no longer log in. Their name stays on past Checklists.', 'Archive'];
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: a.archived ? 'default' : 'destructive', onPress: () => archive(a, !a.archived) },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <View style={ui.card}>
        <Text style={ui.heading}>{admin?.fullName}</Text>
        <Text style={ui.body}>Username: {admin?.username}</Text>
        <Button label="Change password" variant="ghost" onPress={() => router.push('/account/change-password')} />
      </View>
      <Text style={[ui.heading, styles.section]} accessibilityRole="header">Admins</Text>
      <Button label="+ New Admin" onPress={() => router.push('/account/new-admin')} style={styles.gap} />
      {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
      {others?.map((a) => (
        <View key={a.id} style={ui.card} testID={`admin-${a.username}`}>
          <View style={styles.row}>
            <Text style={[ui.heading, styles.name]}>{a.fullName}</Text>
            {a.archived && <Text style={styles.tag}>Archived</Text>}
          </View>
          <Text style={ui.body}>Username: {a.username}</Text>
          <View style={styles.row}>
            <Button
              label="Reset password"
              variant="ghost"
              style={styles.action}
              onPress={() => router.push({ pathname: '/account/reset-password', params: { id: a.id } })}
            />
            <Button
              label={a.archived ? 'Restore' : 'Archive'}
              variant="ghost"
              style={styles.action}
              loading={archiving === a.id}
              onPress={() => confirmArchive(a)}
            />
          </View>
        </View>
      ))}
      <Button label="Log out" variant="ghost" onPress={confirmLogout} loading={busy} style={styles.section} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: theme.space[4] },
  gap: { marginBottom: theme.space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space[2] },
  name: { flexShrink: 1, marginBottom: 0 },
  action: { flex: 1 },
  tag: {
    fontFamily: theme.font.bold,
    fontSize: theme.size.sm,
    color: theme.color.mutedForeground,
    backgroundColor: theme.color.muted,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.space[2],
    paddingVertical: theme.space[1],
  },
});
