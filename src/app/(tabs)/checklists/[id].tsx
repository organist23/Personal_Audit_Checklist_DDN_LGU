import { Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { getChecklist, saveEntries, type Checklist, type Entry, type EntryEdit } from '../../../data/checklists';
import { useSession } from '../../../data/DbProvider';
import { formatDate, formatTime } from '../../../time';
import { Button } from '../../../ui/Button';
import { EntryCard } from '../../../ui/EntryCard';
import { TextField } from '../../../ui/TextField';
import { theme } from '../../../ui/theme';

export default function ChecklistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, admin, unsaved } = useSession();
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');
  const [unmarkedOnly, setUnmarkedOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');
  const running = useRef(false);
  // Counts edits so a save only clears "unsaved" if nothing changed while it ran.
  const edits = useRef(0);

  useEffect(() => {
    getChecklist(db, Number(id))
      .then((c) => {
        setChecklist(c);
        setEntries(c.entries);
      })
      .catch(() => setLoadError('Could not open this Checklist.'));
  }, [db, id]);

  useEffect(() => {
    unsaved.current = dirty;
    return () => {
      unsaved.current = false;
    };
  }, [dirty, unsaved]);

  usePreventRemove(dirty, ({ repeat }) => {
    Alert.alert('Discard changes?', 'Marks you have not saved will be lost.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setDirty(false);
          repeat();
        },
      },
    ]);
  });

  const change = useCallback((entryId: number, patch: Partial<EntryEdit>) => {
    setEntries((list) => list.map((e) => (e.id === entryId ? { ...e, ...patch } : e)));
    setErrors((errs) => {
      const { [entryId]: _, ...rest } = errs;
      return rest;
    });
    edits.current++;
    setDirty(true);
    setMessage('');
  }, []);

  function markAllPresent() {
    setEntries((list) => list.map((e) => (e.mark ? e : { ...e, mark: 'P' })));
    edits.current++;
    setDirty(true);
    setMessage('');
  }

  async function save() {
    if (running.current || !admin) return;
    running.current = true;
    setSaving(true);
    const before = edits.current;
    try {
      const r = await saveEntries(db, Number(id), admin.id, entries);
      if (!r.ok) {
        setErrors(r.errors);
        setMessage('Fix the Entries marked in red, then save again.');
        return;
      }
      if (edits.current === before) setDirty(false);
      setMessage('Saved');
    } catch {
      setMessage('Could not save. Try again.');
    } finally {
      running.current = false;
      setSaving(false);
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toUpperCase();
    // Entries with an error always show, so the red card the message points to is on screen.
    return entries.filter((e) => errors[e.id] || ((!q || e.name.includes(q)) && (!unmarkedOnly || !e.mark)));
  }, [entries, search, unmarkedOnly, errors]);
  const marked = entries.filter((e) => e.mark).length;

  if (!checklist) {
    return (
      <View style={styles.center}>
        {loadError ? (
          <Text style={styles.empty} accessibilityLiveRegion="polite">{loadError}</Text>
        ) : (
          <ActivityIndicator color={theme.color.accent} accessibilityLabel="Loading" />
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.background }}>
      <Stack.Screen options={{ title: checklist.officeName }} />
      <View style={styles.band}>
        <Text style={styles.bandTitle}>LGU/Office: {checklist.officeName}</Text>
        <Text style={styles.bandSub}>{`Date: ${formatDate(checklist.date)} · Time: ${formatTime(checklist.time)}`}</Text>
        <Text style={styles.bandSub}>{`${marked} of ${entries.length} marked`}</Text>
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${entries.length ? (marked / entries.length) * 100 : 0}%` }]} />
        </View>
      </View>
      <FlatList
        data={visible}
        keyExtractor={(e) => String(e.id)}
        renderItem={({ item }) => <EntryCard entry={item} error={errors[item.id]} onChange={change} />}
        contentContainerStyle={{ padding: theme.space[3], paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <View style={styles.filters}>
              <View style={{ flex: 1 }}>
                <TextField label="Search name" value={search} onChangeText={setSearch} style={{ minHeight: 44 }} />
              </View>
              <Pressable
                accessibilityRole="switch"
                accessibilityLabel="Unmarked only"
                accessibilityState={{ checked: unmarkedOnly }}
                onPress={() => setUnmarkedOnly((v) => !v)}
                style={[styles.chip, unmarkedOnly && styles.chipOn]}
              >
                <Text style={[styles.chipText, unmarkedOnly && { color: theme.color.onAccent }]}>Unmarked only</Text>
              </Pressable>
            </View>
            <Button label="Mark all unmarked Present ✓" variant="ghost" onPress={markAllPresent} style={{ marginBottom: theme.space[3] }} />
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No Employees match.</Text>}
      />
      <View style={styles.sticky}>
        {!!message && (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.message, { color: message === 'Saved' ? theme.color.mark.P : theme.color.destructive }]}
          >
            {message}
          </Text>
        )}
        <Button label="Save" onPress={save} loading={saving} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.background },
  band: { backgroundColor: theme.color.primary, paddingHorizontal: theme.space[4], paddingBottom: theme.space[3] },
  bandTitle: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.onPrimary },
  bandSub: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: '#CBD5E1', marginTop: 2 },
  progress: { height: 6, backgroundColor: theme.color.secondary, borderRadius: 3, marginTop: theme.space[2] },
  progressFill: { height: 6, backgroundColor: '#7DD3FC', borderRadius: 3 },
  filters: { flexDirection: 'row', alignItems: 'flex-end', gap: theme.space[2] },
  chip: {
    minHeight: 44,
    paddingHorizontal: theme.space[3],
    borderRadius: 999,
    backgroundColor: theme.color.muted,
    justifyContent: 'center',
    marginBottom: theme.space[4],
  },
  chipOn: { backgroundColor: theme.color.accent },
  chipText: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.secondary },
  empty: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.mutedForeground, textAlign: 'center' },
  sticky: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: theme.space[3],
    backgroundColor: theme.color.card,
    borderTopWidth: 1,
    borderTopColor: theme.color.border,
  },
  message: { fontFamily: theme.font.bold, fontSize: theme.size.sm, marginBottom: theme.space[2], textAlign: 'center' },
});
