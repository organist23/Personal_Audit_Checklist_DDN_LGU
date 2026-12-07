import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Entry, EntryEdit, Late, Mark } from '../data/checklists';
import { formatTime } from '../time';
import { TextField } from './TextField';
import { theme } from './theme';

// Sheet column order and labels from ATTENDANCE DAILY MONITORING SHEETS.xlsx, plus Offset.
// label is what a screen reader says, short is the bold text on the button.
const MARKS: { mark: Mark; label: string; short: string }[] = [
  { mark: 'P', label: 'Present ✓', short: 'P' },
  { mark: 'A', label: 'Absent ✗', short: 'A' },
  { mark: 'TO', label: 'TO', short: 'TO' },
  { mark: 'PLS', label: 'PLS', short: 'PLS' },
  { mark: 'LEAVE', label: 'Leave', short: 'L' },
  { mark: 'OFFSET', label: 'Offset', short: 'Off' },
];
const LATE: { value: Late | null; label: string }[] = [
  { value: null, label: '—' },
  { value: 'LATE', label: 'Late' },
  { value: 'UT', label: 'UT' },
];
const pad = (n: number) => String(n).padStart(2, '0');

type Props = {
  entry: Pick<Entry, 'no' | 'name' | 'status'> & EntryEdit;
  error?: string;
  onChange: (id: number, patch: Partial<EntryEdit>) => void;
};

export const EntryCard = memo(function EntryCard({ entry, error, onChange }: Props) {
  const set = (patch: Partial<EntryEdit>) => onChange(entry.id, patch);

  function pickTime(field: 'timeIn' | 'timeOut') {
    const [h, m] = (entry[field] ?? '08:00').split(':').map(Number);
    DateTimePickerAndroid.open({
      mode: 'time',
      value: new Date(2000, 0, 1, h, m),
      is24Hour: false,
      neutralButton: { label: 'Clear' },
      onChange: (event, value) => {
        if (event.type === 'neutralButtonPressed') set({ [field]: null });
        else if (event.type === 'set' && value) set({ [field]: `${pad(value.getHours())}:${pad(value.getMinutes())}` });
      },
    });
  }

  return (
    <View style={[styles.card, !!error && { borderColor: theme.color.destructive }]}>
      <View style={styles.nameRow}>
        <Text style={styles.no}>{entry.no}.</Text>
        <Text style={styles.name}>{entry.name}</Text>
      </View>
      <Text style={styles.status}>{entry.status}</Text>

      <View style={styles.row}>
        {(['timeIn', 'timeOut'] as const).map((field) => {
          const label = field === 'timeIn' ? 'Time In' : 'Time Out';
          return (
            <Pressable
              key={field}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${entry.name}`}
              accessibilityHint="Opens a time picker"
              onPress={() => pickTime(field)}
              style={styles.time}
            >
              <Text style={styles.small}>{label}</Text>
              <Text style={styles.timeValue}>{entry[field] ? formatTime(entry[field]!) : '—'}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.marks}>
        {MARKS.map(({ mark, label, short }) => {
          const on = entry.mark === mark;
          const color = theme.color.mark[mark];
          return (
            <Pressable
              key={mark}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${entry.name}`}
              accessibilityState={{ selected: on }}
              onPress={() => (on ? set({ mark: null, late: null }) : set({ mark, late: mark === 'P' ? entry.late : null }))}
              style={[styles.mark, on && { backgroundColor: color, borderColor: color }]}
            >
              <Text style={[styles.markText, on && { color: theme.color.onAccent }]}>{short}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.small, { marginTop: theme.space[2] }]}>Late / Undertime</Text>
      <View style={styles.segs}>
        {LATE.map(({ value, label }, i) => {
          const off = entry.mark !== 'P';
          const on = !off && entry.late === value;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${entry.name}`}
              accessibilityState={{ selected: on, disabled: off }}
              disabled={off}
              onPress={() => set({ late: value })}
              style={[styles.seg, i > 0 && { borderLeftWidth: 0 }, on && styles.segOn, off && { opacity: 0.45 }]}
            >
              <Text style={[styles.segText, on && { color: theme.color.onPrimary }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: theme.space[3] }}>
        <TextField
          label="Remarks"
          accessibilityLabel={`Remarks, ${entry.name}`}
          value={entry.remarks}
          onChangeText={(remarks) => set({ remarks })}
          autoCapitalize="sentences"
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.color.card,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    padding: theme.space[3],
    marginBottom: theme.space[2],
  },
  nameRow: { flexDirection: 'row', gap: theme.space[1] },
  no: { color: theme.color.mutedForeground, fontFamily: theme.font.regular, fontSize: theme.size.md },
  name: { flex: 1, fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
  status: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground, marginTop: 2 },
  row: { flexDirection: 'row', gap: theme.space[2], marginTop: theme.space[2] },
  time: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.space[2],
    paddingVertical: 4,
    justifyContent: 'center',
  },
  error: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.destructive, marginTop: 4 },
  small: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground },
  timeValue: { fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
  marks: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: theme.space[2] },
  mark: {
    width: '31.8%',
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: theme.color.border,
    backgroundColor: theme.color.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.secondary },
  segs: { flexDirection: 'row', marginTop: 2 },
  seg: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.color.border,
    backgroundColor: theme.color.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segOn: { backgroundColor: theme.color.primary, borderColor: theme.color.primary },
  segText: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.secondary },
});
