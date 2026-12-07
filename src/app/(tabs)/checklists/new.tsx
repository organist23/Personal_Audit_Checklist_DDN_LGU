import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { listActiveOffices, startChecklist } from '../../../data/checklists';
import { useSession } from '../../../data/DbProvider';
import { formatDate, formatTime, nowManila } from '../../../time';
import { Button } from '../../../ui/Button';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

type Office = { id: number; name: string; employeeCount: number };
const pad = (n: number) => String(n).padStart(2, '0');

export default function NewChecklist() {
  const { db } = useSession();
  const [offices, setOffices] = useState<Office[] | null>(null);
  const [officeId, setOfficeId] = useState<number | null>(null);
  const [when, setWhen] = useState(nowManila);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const running = useRef(false);

  useFocusEffect(
    useCallback(() => {
      listActiveOffices(db)
        .then(setOffices)
        .catch(() => setLoadError('Could not load Offices.'));
    }, [db]),
  );

  // The picker works in the phone's local time; the stored value is the Manila wall-clock date and time.
  function pick(mode: 'date' | 'time') {
    const [y, mo, d] = when.date.split('-').map(Number);
    const [h, mi] = when.time.split(':').map(Number);
    DateTimePickerAndroid.open({
      mode,
      value: new Date(y, mo - 1, d, h, mi),
      is24Hour: false,
      onChange: (event, value) => {
        if (event.type !== 'set' || !value) return;
        setWhen((w) =>
          mode === 'date'
            ? { ...w, date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}` }
            : { ...w, time: `${pad(value.getHours())}:${pad(value.getMinutes())}` },
        );
      },
    });
  }

  async function start() {
    if (officeId === null || running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await startChecklist(db, officeId, when.date, when.time);
      if (!r.ok) return setError(r.error);
      router.replace(`/checklists/${r.checklistId}`);
    } catch {
      setError('Could not start the Checklist. Try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <Text style={ui.heading} accessibilityRole="header">Choose an Office</Text>
      {!!loadError && <Text style={ui.error} accessibilityLiveRegion="polite">{loadError}</Text>}
      <View accessibilityRole="radiogroup">
        {offices?.map((o) => {
          const selected = o.id === officeId;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${o.name}, ${o.employeeCount} Employees`}
              onPress={() => {
                setOfficeId(o.id);
                setError('');
              }}
              style={[styles.office, selected && styles.officeOn]}
            >
              <Text style={[styles.officeName, selected && { color: theme.color.onAccent }]}>{o.name}</Text>
              <Text style={[styles.count, selected && { color: theme.color.onAccent }]}>{o.employeeCount} Employees</Text>
            </Pressable>
          );
        })}
      </View>
      {officeId !== null && (
        <View style={styles.footer}>
          <View style={styles.row}>
            <Button style={{ flex: 1 }} variant="ghost" label={`Date: ${formatDate(when.date)}`} onPress={() => pick('date')} />
            <Button style={{ flex: 1 }} variant="ghost" label={`Time: ${formatTime(when.time)}`} onPress={() => pick('time')} />
          </View>
          {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
          <Button label="Start checklist" onPress={start} loading={busy} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  office: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.color.card,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space[4],
    marginBottom: theme.space[2],
  },
  officeOn: { backgroundColor: theme.color.accent, borderColor: theme.color.accent },
  officeName: { fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
  count: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.mutedForeground },
  footer: { marginTop: theme.space[3] },
  row: { flexDirection: 'row', gap: theme.space[2], marginBottom: theme.space[3] },
});
