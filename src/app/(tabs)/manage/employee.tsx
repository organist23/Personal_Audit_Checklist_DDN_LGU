import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text } from 'react-native';
import { useSession } from '../../../data/DbProvider';
import { listEmployees, listItems, saveEmployee, type EmployeeInput } from '../../../data/manage';
import { Button } from '../../../ui/Button';
import { OptionSheet, type Option } from '../../../ui/OptionSheet';
import { ui } from '../../../ui/styles';
import { TextField } from '../../../ui/TextField';
import { theme } from '../../../ui/theme';

type Errors = Partial<Record<'last' | 'first' | 'officeId' | 'statusId' | 'form', string>>;
const EMPTY: EmployeeInput = { last: '', first: '', middle: '', ext: '', position: '', officeId: null, statusId: null };

// Add or edit an Employee. Changing the Office is a transfer.
export default function Employee() {
  const { db } = useSession();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const [form, setForm] = useState<EmployeeInput>(EMPTY);
  const [offices, setOffices] = useState<Option[]>([]);
  const [statuses, setStatuses] = useState<Option[]>([]);
  const [picking, setPicking] = useState<'office' | 'status' | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  // An edit saves only after its Employee has loaded, so a failed load never turns into a new Employee.
  const [loaded, setLoaded] = useState(!id);
  const busy = useRef(false);
  const set = (k: 'last' | 'first' | 'middle' | 'ext' | 'position') => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    (async () => {
      const [o, s, all] = await Promise.all([
        listItems(db, 'offices', false),
        listItems(db, 'employment_statuses', false),
        id ? Promise.all([listEmployees(db, false), listEmployees(db, true)]).then(([a, b]) => [...a, ...b]) : [],
      ]);
      const e = all.find((r) => r.id === id);
      if (id && !e) return setFailure('Could not find this Employee.');
      const officeOptions: Option[] = o.map((x) => ({ id: x.id, label: x.name }));
      const statusOptions: Option[] = s.map((x) => ({ id: x.id, label: x.name }));
      if (e) {
        // An Employee keeps an archived Office or Status they already have.
        if (!officeOptions.some((x) => x.id === e.officeId)) officeOptions.push({ id: e.officeId, label: `${e.office} (archived)` });
        if (!statusOptions.some((x) => x.id === e.statusId)) statusOptions.push({ id: e.statusId, label: `${e.status} (archived)` });
        setForm({ id: e.id, last: e.last, first: e.first, middle: e.middle, ext: e.ext, position: e.position, officeId: e.officeId, statusId: e.statusId });
      }
      setOffices(officeOptions);
      setStatuses(statusOptions);
      setLoaded(true);
    })().catch(() => setFailure('Could not load. Try again.'));
  }, [db, id]);

  async function save() {
    if (busy.current || !loaded) return;
    busy.current = true;
    setSaving(true);
    setFailure('');
    setErrors({});
    try {
      const r = await saveEmployee(db, form);
      if (!r.ok) return setErrors(r.errors);
      Alert.alert(id ? 'Employee saved' : 'Employee added');
      router.back();
    } catch {
      setFailure('Could not save. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const label = (options: Option[], value: number | null) => options.find((o) => o.id === value)?.label ?? 'Choose';
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={ui.screen} keyboardShouldPersistTaps="handled">
        {!!errors.form && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.form}</Text>}
        <TextField label="Last name" value={form.last} onChangeText={set('last')} error={errors.last} autoCapitalize="characters" />
        <TextField label="First name" value={form.first} onChangeText={set('first')} error={errors.first} autoCapitalize="characters" />
        <TextField label="Middle name" value={form.middle} onChangeText={set('middle')} autoCapitalize="characters" />
        <TextField label="Ext (optional)" value={form.ext} onChangeText={set('ext')} autoCapitalize="characters" />
        <Button label={`Office: ${label(offices, form.officeId)} ▾`} variant="ghost" onPress={() => setPicking('office')} />
        {!!errors.officeId && <Text style={styles.error}>{errors.officeId}</Text>}
        <Button
          label={`Employment Status: ${label(statuses, form.statusId)} ▾`}
          variant="ghost"
          onPress={() => setPicking('status')}
          style={styles.picker}
        />
        {!!errors.statusId && <Text style={styles.error}>{errors.statusId}</Text>}
        <TextField label="Position (optional)" value={form.position} onChangeText={set('position')} style={styles.picker} />
        {!!failure && <Text style={ui.error} accessibilityLiveRegion="polite">{failure}</Text>}
        <Button label="Save" onPress={save} loading={saving} disabled={!loaded} />
      </ScrollView>
      <OptionSheet
        visible={picking !== null}
        title={picking === 'office' ? 'Choose an Office' : 'Choose an Employment Status'}
        options={picking === 'office' ? offices : statuses}
        selected={picking === 'office' ? form.officeId : form.statusId}
        onSelect={(v) => setForm((f) => (picking === 'office' ? { ...f, officeId: v } : { ...f, statusId: v }))}
        onClose={() => setPicking(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  picker: { marginTop: theme.space[3] },
  error: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.destructive, marginTop: theme.space[1] },
});
