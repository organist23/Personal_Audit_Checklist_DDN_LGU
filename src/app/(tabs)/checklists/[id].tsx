import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  deleteChecklist,
  getChecklist,
  moveChecklist,
  saveEntries,
  type Checklist,
  type Entry,
  type EntryEdit,
} from '../../../data/checklists';
import { useSession } from '../../../data/DbProvider';
import { printFile, shareFile, writePdf, writeXlsx } from '../../../export/files';
import { formatDate, formatTime } from '../../../time';
import { Button } from '../../../ui/Button';
import { EntryCard } from '../../../ui/EntryCard';
import { TextField } from '../../../ui/TextField';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

type Action = 'xlsx' | 'print' | 'pdf';
const pad = (n: number) => String(n).padStart(2, '0');
const ACTIONS: { action: Action; label: string }[] = [
  { action: 'xlsx', label: 'Share Excel (.xlsx)' },
  { action: 'print', label: 'Print PDF' },
  { action: 'pdf', label: 'Share PDF' },
];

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
  // Edits also close the export buttons, so an export never skips unsaved marks.
  const edits = useRef(0);
  const [panel, setPanel] = useState(false);
  const [exporting, setExporting] = useState<Action | null>(null);
  const exportRunning = useRef(false);
  const [moving, setMoving] = useState(false);
  const moveRunning = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleted, setDeleted] = useState(false);
  const deleteRunning = useRef(false);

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

  // Navigates after the render that cleared "dirty", so the discard prompt never fires for a deleted Checklist.
  useEffect(() => {
    if (deleted) router.dismissTo('/checklists');
  }, [deleted]);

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
    setPanel(false);
    setMessage('');
  }, []);

  function markAllPresent() {
    setEntries((list) => list.map((e) => (e.mark ? e : { ...e, mark: 'P' })));
    edits.current++;
    setDirty(true);
    setPanel(false);
    setMessage('');
  }

  async function save(): Promise<boolean> {
    if (running.current || !admin) return false;
    running.current = true;
    setSaving(true);
    const before = edits.current;
    try {
      const r = await saveEntries(db, Number(id), admin.id, entries);
      if (!r.ok) {
        setErrors(r.errors);
        setMessage('Fix the Entries marked in red, then save again.');
        return false;
      }
      if (edits.current === before) setDirty(false);
      setMessage('Saved');
      return edits.current === before;
    } catch {
      setMessage('Could not save. Try again.');
      return false;
    } finally {
      running.current = false;
      setSaving(false);
    }
  }

  // The export uses saved marks only, so unsaved changes are saved first or the export is cancelled.
  function openExport() {
    if (!dirty) return setPanel((v) => !v);
    Alert.alert('Save changes first?', 'The export uses saved marks only.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Save', onPress: async () => setPanel(await save()) },
    ]);
  }

  async function runExport(action: Action) {
    if (exportRunning.current) return;
    exportRunning.current = true;
    setExporting(action);
    setMessage('');
    try {
      let uri: string;
      try {
        const saved = await getChecklist(db, Number(id));
        uri = action === 'xlsx' ? await writeXlsx(saved) : await writePdf(saved);
      } catch (e) {
        // The cause shows in the Expo terminal; the Admin sees a plain message.
        console.warn('Export failed:', e);
        setMessage('Could not create the file. Try again.');
        return;
      }
      // Android rejects only when the dialog is dismissed: that is a cancel, not an error.
      await (action === 'print' ? printFile(uri) : shareFile(uri)).catch(() => undefined);
    } finally {
      exportRunning.current = false;
      setExporting(null);
    }
  }

  // The pickers work in the phone's local time; the stored value is the Manila wall-clock date and time.
  function changeSlot() {
    if (dirty) return setMessage('Save your changes first.');
    if (moveRunning.current || !checklist) return;
    const [y, mo, d] = checklist.date.split('-').map(Number);
    const [h, mi] = checklist.time.split(':').map(Number);
    const value = new Date(y, mo - 1, d, h, mi);
    DateTimePickerAndroid.open({
      mode: 'date',
      value,
      onChange: (event, day) => {
        if (event.type !== 'set' || !day) return;
        const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
        DateTimePickerAndroid.open({
          mode: 'time',
          value,
          is24Hour: false,
          onChange: (e, t) => {
            if (e.type === 'set' && t) move(date, `${pad(t.getHours())}:${pad(t.getMinutes())}`);
          },
        });
      },
    });
  }

  async function move(date: string, time: string) {
    if (moveRunning.current) return;
    moveRunning.current = true;
    setMoving(true);
    setMessage('');
    try {
      const r = await moveChecklist(db, Number(id), date, time);
      if (!r.ok) return setMessage(r.error);
      setChecklist((c) => c && { ...c, date, time });
      setMessage(`Moved to ${formatDate(date)} · ${formatTime(time)}`);
    } catch {
      setMessage('Could not move. Try again.');
    } finally {
      moveRunning.current = false;
      setMoving(false);
    }
  }

  async function remove() {
    if (deleteRunning.current) return;
    deleteRunning.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteChecklist(db, Number(id));
      setDirty(false);
      setDeleted(true);
    } catch {
      setDeleteError('Could not delete. Try again.');
    } finally {
      deleteRunning.current = false;
      setDeleting(false);
    }
  }

  function closeConfirm() {
    setConfirming(false);
    setTyped('');
    setDeleteError('');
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
        <Button label="Change date or time" variant="ghost" onPress={changeSlot} loading={moving} style={styles.change} />
        <View style={styles.progress}>
          <View style={[styles.progressFill, { width: `${entries.length ? (marked / entries.length) * 100 : 0}%` }]} />
        </View>
      </View>
      <FlatList
        data={visible}
        keyExtractor={(e) => String(e.id)}
        renderItem={({ item }) => <EntryCard entry={item} error={errors[item.id]} onChange={change} />}
        contentContainerStyle={{ padding: theme.space[3], paddingBottom: panel ? 290 : 96 }}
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
        ListFooterComponent={
          <Button label="Delete checklist" variant="destructive" onPress={() => setConfirming(true)} style={{ marginTop: theme.space[4] }} />
        }
      />
      <Modal visible={confirming} transparent animationType="fade" onRequestClose={closeConfirm}>
        <View style={styles.scrim}>
          <View style={[ui.card, styles.dialog]}>
            <Text style={styles.dialogText}>
              {`Delete the ${checklist.officeName} Checklist of ${formatDate(checklist.date)} at ${formatTime(checklist.time)}? Its Entries are removed for good.`}
            </Text>
            <TextField label={`Type ${checklist.officeName} to confirm`} value={typed} onChangeText={setTyped} autoCapitalize="characters" />
            {!!deleteError && <Text style={ui.error} accessibilityLiveRegion="polite">{deleteError}</Text>}
            <View style={styles.bar}>
              <Button label="Cancel" variant="ghost" onPress={closeConfirm} style={{ flex: 1 }} />
              <Button
                label="Delete"
                variant="destructive"
                onPress={remove}
                loading={deleting}
                disabled={typed.trim().toUpperCase() !== checklist.officeName.trim().toUpperCase()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
      <View style={styles.sticky}>
        {!!message && (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.message, { color: message === 'Saved' || message.startsWith('Moved to') ? theme.color.mark.P : theme.color.destructive }]}
          >
            {message}
          </Text>
        )}
        {panel && (
          <View style={[ui.card, styles.panel]}>
            {ACTIONS.map(({ action, label }) => (
              <Button
                key={action}
                label={label}
                variant="ghost"
                onPress={() => runExport(action)}
                loading={exporting === action}
                disabled={!!exporting && exporting !== action}
              />
            ))}
          </View>
        )}
        <View style={styles.bar}>
          <Button label="Save" onPress={save} loading={saving} style={{ flex: 1 }} />
          <Button label="Export ▾" variant="ghost" onPress={openExport} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.color.background },
  band: { backgroundColor: theme.color.primary, paddingHorizontal: theme.space[4], paddingBottom: theme.space[3] },
  bandTitle: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.onPrimary },
  bandSub: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: '#CBD5E1', marginTop: 2 },
  change: { minHeight: 44, marginTop: theme.space[2], alignSelf: 'flex-start' },
  scrim: { flex: 1, justifyContent: 'center', padding: theme.space[4], backgroundColor: theme.color.scrim },
  dialog: { marginBottom: 0 },
  dialogText: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.foreground, lineHeight: 24, marginBottom: theme.space[4] },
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
  panel: { marginBottom: theme.space[2], gap: theme.space[2] },
  bar: { flexDirection: 'row', gap: theme.space[2] },
  message: { fontFamily: theme.font.bold, fontSize: theme.size.sm, marginBottom: theme.space[2], textAlign: 'center' },
});
