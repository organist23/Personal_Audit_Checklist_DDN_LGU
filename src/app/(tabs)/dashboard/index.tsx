import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { listActiveOffices } from '../../../data/checklists';
import { dashboard, listStatuses, type CountKey } from '../../../data/dashboard';
import { useSession } from '../../../data/DbProvider';
import { formatDay, formatTime, nowManila, toYmd } from '../../../time';
import { COUNTS } from '../../../ui/counts';
import { OptionSheet, type Option } from '../../../ui/OptionSheet';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

type Data = Awaited<ReturnType<typeof dashboard>>;
// "JOB ORDER" -> "Job Order", "CO-TERMINOUS" -> "Co-terminous".
const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const OFFICE_COUNTS = COUNTS.filter((c) => c.key !== 'LATE' && c.key !== 'UNMARKED');
const SHORT: Partial<Record<CountKey, string>> = { P: 'P', A: 'A', TO: 'TO', PLS: 'PLS', LEAVE: 'L', OFFSET: 'Off' };

export default function Dashboard() {
  const { db } = useSession();
  const [date, setDate] = useState(() => nowManila().date);
  const [officeId, setOfficeId] = useState<number | null>(null);
  const [statusId, setStatusId] = useState<number | null>(null);
  const [offices, setOffices] = useState<Option[]>([]);
  const [statuses, setStatuses] = useState<Option[]>([]);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  // Until the Admin picks a date, the Dashboard follows today, even if the app stayed open overnight.
  const picked = useRef(false);

  useFocusEffect(
    useCallback(() => {
      const today = nowManila().date;
      if (!picked.current && date !== today) {
        setDate(today);
        return;
      }
      let live = true;
      setError('');
      Promise.all([dashboard(db, date, { officeId: officeId ?? undefined, statusId: statusId ?? undefined }), listActiveOffices(db), listStatuses(db)])
        .then(([d, o, s]) => {
          if (!live) return;
          setData(d);
          setOffices([{ id: null, label: 'All offices' }, ...o.map((x) => ({ id: x.id, label: x.name }))]);
          setStatuses([{ id: null, label: 'All' }, ...s.map((x) => ({ id: x.id, label: titleCase(x.name) }))]);
          // A picked Office or Status archived since is no longer a choice: go back to All.
          if (officeId !== null && !o.some((x) => x.id === officeId)) setOfficeId(null);
          if (statusId !== null && !s.some((x) => x.id === statusId)) setStatusId(null);
        })
        .catch(() => live && setError('Could not load the Dashboard.'));
      return () => {
        live = false;
      };
    }, [db, date, officeId, statusId]),
  );

  function pickDate() {
    const [y, m, d] = date.split('-').map(Number);
    DateTimePickerAndroid.open({
      mode: 'date',
      value: new Date(y, m - 1, d),
      onChange: (event, value) => {
        if (event.type !== 'set' || !value) return;
        picked.current = true;
        setDate(toYmd(value));
      },
    });
  }

  function showNames(key: CountKey | 'ALL', forOffice?: number) {
    const office = forOffice ?? officeId;
    router.push({
      pathname: '/dashboard/names',
      params: { date, key, ...(office ? { officeId: String(office) } : {}), ...(statusId ? { statusId: String(statusId) } : {}) },
    });
  }

  const officeLabel = offices.find((o) => o.id === officeId)?.label ?? 'All offices';

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.background }}>
      <View style={styles.band}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Date: ${formatDay(date)}`} onPress={pickDate} style={styles.bandButton}>
          <Text style={styles.bandText}>{`Date: ${formatDay(date)} ▾`}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Office: ${officeLabel}`} onPress={() => setPicking(true)} style={styles.bandButton}>
          <Text style={styles.bandText}>{`Office: ${officeLabel} ▾`}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: theme.space[3] }}>
        <ScrollView horizontal accessibilityRole="radiogroup" showsHorizontalScrollIndicator={false} style={{ marginBottom: theme.space[3] }}>
          {statuses.map((s) => {
            const on = s.id === statusId;
            return (
              <Pressable
                key={String(s.id)}
                accessibilityRole="radio"
                accessibilityLabel={s.label}
                accessibilityState={{ checked: on }}
                onPress={() => setStatusId(s.id)}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && { color: theme.color.onAccent }]}>{s.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
        {!data && !error && <ActivityIndicator color={theme.color.accent} accessibilityLabel="Loading" />}

        {data && !error && (
          <>
            <View style={styles.tiles}>
              {COUNTS.map(({ key, label, color }) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}, ${data.totals[key]}`}
                  onPress={() => showNames(key)}
                  style={styles.tile}
                >
                  <Text style={[styles.tileCount, { color }]}>{data.totals[key]}</Text>
                  <Text style={styles.tileLabel}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.section}>Per office · latest check · tap a count to see names</Text>
            {data.offices.map((o) => (
              <View key={o.id} style={styles.card} accessibilityLabel={`${o.name} card`}>
                <Pressable
                  // A "Not checked" Office has no list to open, so it is plain text, not a button.
                  accessibilityRole={o.time ? 'button' : undefined}
                  accessibilityLabel={o.time ? `${o.name}, all Employees` : undefined}
                  disabled={!o.time}
                  onPress={() => showNames('ALL', o.id)}
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
                >
                  <Text style={styles.office}>{o.time ? `${o.name} ›` : o.name}</Text>
                  <Text style={styles.small}>
                    {o.time ? `${formatTime(o.time)}${o.counts.UNMARKED ? ` · ${o.counts.UNMARKED} unmarked` : ''}` : 'Not checked'}
                  </Text>
                </Pressable>
                {o.time && (
                  <View style={styles.counts}>
                    {OFFICE_COUNTS.map(({ key, label, color }) => (
                      <Pressable
                        key={key}
                        accessibilityRole="button"
                        accessibilityLabel={`${o.name}, ${label}, ${o.counts[key]}`}
                        onPress={() => showNames(key, o.id)}
                        style={styles.count}
                      >
                        <Text style={[styles.countText, { color }]}>{`${SHORT[key]} ${o.counts[key]}`}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>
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
  band: { backgroundColor: theme.color.primary, paddingHorizontal: theme.space[3], paddingBottom: theme.space[3], flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] },
  bandButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: theme.space[3], borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.color.secondary },
  bandText: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.onPrimary },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: theme.space[3], borderRadius: 999, backgroundColor: theme.color.muted, marginRight: theme.space[2] },
  chipOn: { backgroundColor: theme.color.accent },
  chipText: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.secondary },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2], marginBottom: theme.space[3] },
  tile: {
    width: '31.8%',
    minHeight: 64,
    backgroundColor: theme.color.card,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.space[2],
  },
  tileCount: { fontFamily: theme.font.bold, fontSize: 22 },
  tileLabel: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground },
  section: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground, marginBottom: theme.space[2] },
  card: { backgroundColor: theme.color.card, borderWidth: 1, borderColor: theme.color.border, borderRadius: theme.radius.md, padding: theme.space[3], marginBottom: theme.space[2] },
  row: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.space[2] },
  office: { flex: 1, fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
  small: { fontFamily: theme.font.regular, fontSize: 12, color: theme.color.mutedForeground },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: theme.space[2] },
  count: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: theme.space[2], borderRadius: theme.radius.sm, backgroundColor: theme.color.muted },
  countText: { fontFamily: theme.font.bold, fontSize: theme.size.sm },
});
