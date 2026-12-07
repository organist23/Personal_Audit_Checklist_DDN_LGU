import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { latestChecklists, listActiveOffices, listChecklists, type ChecklistRow } from '../../../data/checklists';
import { useSession } from '../../../data/DbProvider';
import { printFile, shareFile, writeAllPdf, writeAllXlsx } from '../../../export/files';
import { formatDate, formatTime, nowManila, toYmd } from '../../../time';
import { Button } from '../../../ui/Button';
import { OptionSheet, type Option } from '../../../ui/OptionSheet';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

type Action = 'xlsx' | 'print' | 'pdf';
const ALL_ACTIONS: { action: Action; label: string }[] = [
  { action: 'xlsx', label: 'Share all offices (.xlsx)' },
  { action: 'print', label: 'Print all offices (PDF)' },
  { action: 'pdf', label: 'Share all offices (PDF)' },
];
// edited_at is stored in UTC; the card shows Manila time.
const editedTime = (iso: string) => formatTime(new Date(Date.parse(iso) + 8 * 3600_000).toISOString().slice(11, 16));

export default function Checklists() {
  const { db } = useSession();
  const [officeId, setOfficeId] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [offices, setOffices] = useState<Option[]>([]);
  const [rows, setRows] = useState<ChecklistRow[] | null>(null);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [exporting, setExporting] = useState<Action | null>(null);
  const [exportMessage, setExportMessage] = useState('');
  const exportRunning = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      setError('');
      setExportMessage('');
      Promise.all([listChecklists(db, { officeId: officeId ?? undefined, date: date ?? undefined }), listActiveOffices(db)])
        .then(([r, o]) => {
          if (!live) return;
          setRows(r);
          setOffices([{ id: null, label: 'All' }, ...o.map((x) => ({ id: x.id, label: x.name }))]);
          // A picked Office archived since is no longer a choice: go back to All.
          if (officeId !== null && !o.some((x) => x.id === officeId)) setOfficeId(null);
        })
        .catch(() => live && setError('Could not load the Checklists.'));
      return () => {
        live = false;
      };
    }, [db, officeId, date]),
  );

  function pickDate() {
    const [y, m, d] = (date ?? nowManila().date).split('-').map(Number);
    DateTimePickerAndroid.open({
      mode: 'date',
      value: new Date(y, m - 1, d),
      onChange: (event, value) => {
        if (event.type === 'set' && value) setDate(toYmd(value));
      },
    });
  }

  async function exportAll(action: Action) {
    if (exportRunning.current || !date) return;
    exportRunning.current = true;
    setExporting(action);
    setExportMessage('');
    try {
      let uri: string;
      try {
        const cs = await latestChecklists(db, date);
        if (!cs.length) return setExportMessage('No Checklist exists that date.');
        uri = action === 'xlsx' ? await writeAllXlsx(date, cs) : await writeAllPdf(date, cs);
      } catch (e) {
        // The cause shows in the Expo terminal; the Admin sees a plain message.
        console.warn('Export failed:', e);
        setExportMessage('Could not create the file. Try again.');
        return;
      }
      // Android rejects only when the dialog is dismissed: that is a cancel, not an error.
      await (action === 'print' ? printFile(uri) : shareFile(uri)).catch(() => undefined);
    } finally {
      exportRunning.current = false;
      setExporting(null);
    }
  }

  const officeLabel = offices.find((o) => o.id === officeId)?.label ?? 'All';
  const dateLabel = date ? formatDate(date) : 'Any';

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.background }}>
      <FlatList
        data={error ? [] : (rows ?? [])}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: theme.space[3] }}
        ListHeaderComponent={
          <View>
            <Button label="+ New checklist" onPress={() => router.push('/checklists/new')} style={{ marginBottom: theme.space[3] }} />
            <View style={styles.filters}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Office: ${officeLabel}`} onPress={() => setPicking(true)} style={styles.filter}>
                <Text style={styles.filterText}>{`Office: ${officeLabel} ▾`}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Date: ${dateLabel}`} onPress={pickDate} style={styles.filter}>
                <Text style={styles.filterText}>{`Date: ${dateLabel} ▾`}</Text>
              </Pressable>
              {date && (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear date" onPress={() => setDate(null)} style={styles.filter}>
                  <Text style={styles.filterText}>Clear</Text>
                </Pressable>
              )}
            </View>
            {date && (
              <View style={[ui.card, styles.allCard]}>
                <Text style={styles.office}>{`All offices · ${formatDate(date)}`}</Text>
                {ALL_ACTIONS.map(({ action, label }) => (
                  <Button
                    key={action}
                    label={label}
                    variant="ghost"
                    onPress={() => exportAll(action)}
                    loading={exporting === action}
                    disabled={!!exporting && exporting !== action}
                  />
                ))}
                {!!exportMessage && <Text style={styles.exportMessage} accessibilityLiveRegion="polite">{exportMessage}</Text>}
              </View>
            )}
            {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
            {!rows && !error && <ActivityIndicator color={theme.color.accent} accessibilityLabel="Loading" />}
          </View>
        }
        ListEmptyComponent={rows && !error ? <Text style={styles.empty}>No Checklists match.</Text> : undefined}
        renderItem={({ item: c }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${c.officeName}, ${formatDate(c.date)}, ${formatTime(c.time)}, ${c.employeeCount} Employees, ${c.markedCount} marked`}
            onPress={() => router.push({ pathname: '/checklists/[id]', params: { id: String(c.id) } })}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.office}>{c.officeName}</Text>
            <Text style={styles.small}>{`${formatDate(c.date)} · ${formatTime(c.time)}`}</Text>
            <Text style={styles.small}>{`${c.employeeCount} Employees · ${c.markedCount} marked`}</Text>
            {c.editedBy && c.editedAt && <Text style={styles.small}>{`Edited by ${c.editedBy}, ${editedTime(c.editedAt)}`}</Text>}
          </Pressable>
        )}
      />
      <OptionSheet
        visible={picking}
        title="Choose an Office"
        options={offices}
        selected={officeId}
        onSelect={setOfficeId}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2], marginBottom: theme.space[3] },
  filter: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: theme.space[3],
    borderRadius: 999,
    backgroundColor: theme.color.muted,
  },
  filterText: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.secondary },
  card: { backgroundColor: theme.color.card, borderWidth: 1, borderColor: theme.color.border, borderRadius: theme.radius.md, padding: theme.space[3], marginBottom: theme.space[2] },
  office: { fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
  small: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground, marginTop: 2 },
  allCard: { gap: theme.space[2] },
  exportMessage: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.destructive, textAlign: 'center' },
  empty: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.mutedForeground, textAlign: 'center', marginTop: theme.space[5] },
});
