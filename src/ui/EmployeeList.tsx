import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../data/DbProvider';
import { deleteEmployee, employeeInUse, listEmployees, listItems, setEmployeeArchived, type EmployeeRow } from '../data/manage';
import { Button } from './Button';
import { ConfirmDelete } from './ConfirmDelete';
import { OptionSheet, type Option } from './OptionSheet';
import { ui } from './styles';
import { TextField } from './TextField';
import { theme } from './theme';

// The Manage list of Employees, with search and Office and Employment Status filters.
export function EmployeeList({ archived }: { archived: boolean }) {
  const { db } = useSession();
  const [rows, setRows] = useState<EmployeeRow[] | null>(null);
  const [offices, setOffices] = useState<Option[]>([]);
  const [statuses, setStatuses] = useState<Option[]>([]);
  const [search, setSearch] = useState('');
  const [officeId, setOfficeId] = useState<number | null>(null);
  const [statusId, setStatusId] = useState<number | null>(null);
  const [picking, setPicking] = useState<'office' | 'status' | null>(null);
  const [error, setError] = useState('');
  // A message that leaves the list on screen, such as why an Employee cannot be deleted.
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<EmployeeRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const running = useRef(false);

  // Only the latest load is shown, so a quick Active/Archived switch never shows the other view's rows.
  const latest = useRef(0);
  const load = useCallback(() => {
    const n = ++latest.current;
    return Promise.all([listEmployees(db, archived), listItems(db, 'offices', false), listItems(db, 'employment_statuses', false)])
        .then(([e, o, s]) => {
          if (n !== latest.current) return;
          setRows(e);
          setOffices([{ id: null, label: 'All' }, ...o.map((x) => ({ id: x.id, label: x.name }))]);
          setStatuses([{ id: null, label: 'All' }, ...s.map((x) => ({ id: x.id, label: x.name }))]);
          if (officeId !== null && !o.some((x) => x.id === officeId)) setOfficeId(null);
          if (statusId !== null && !s.some((x) => x.id === statusId)) setStatusId(null);
        })
        .catch(() => n === latest.current && setError('Could not load the Employees.'));
  }, [db, archived, officeId, statusId]);
  useFocusEffect(
    useCallback(() => {
      setError('');
      setNotice('');
      load();
    }, [load]),
  );

  const visible = useMemo(() => {
    const q = search.trim().toUpperCase();
    return (rows ?? []).filter(
      (r) => (!q || r.name.includes(q)) && (officeId === null || r.officeId === officeId) && (statusId === null || r.statusId === statusId),
    );
  }, [rows, search, officeId, statusId]);

  async function run(id: number, task: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await task();
      await load();
    } catch {
      setError('Could not save. Try again.');
    } finally {
      running.current = false;
      setBusyId(null);
    }
  }

  function confirmArchive(e: EmployeeRow) {
    Alert.alert(`Archive ${e.name}?`, 'They are left off new Checklists. Past Checklists keep them.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Archive', style: 'destructive', onPress: () => run(e.id, () => setEmployeeArchived(db, e.id, true)) },
    ]);
  }

  async function askDelete(e: EmployeeRow) {
    setNotice('');
    try {
      const inUse = await employeeInUse(db, e.id);
      if (inUse) return setNotice(inUse);
      setDeleteError('');
      setDeleting(e);
    } catch {
      setNotice('Could not check this Employee. Try again.');
    }
  }

  async function remove() {
    if (!deleting || running.current) return;
    running.current = true;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      const r = await deleteEmployee(db, deleting.id);
      if (!r.ok) setDeleteError(r.error);
      else {
        setDeleting(null);
        await load();
      }
    } catch {
      setDeleteError('Could not delete. Try again.');
    } finally {
      running.current = false;
      setDeleteBusy(false);
    }
  }

  const label = (options: Option[], id: number | null) => options.find((o) => o.id === id)?.label ?? 'All';
  return (
    <>
      <FlatList
        data={error ? [] : visible}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={ui.screen}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            {!archived && <Button label="+ New Employee" onPress={() => router.push('/manage/employee')} style={styles.gap} />}
            <TextField label="Search name" value={search} onChangeText={setSearch} />
            <View style={[styles.row, styles.gap]}>
              <Button label={`Office: ${label(offices, officeId)} ▾`} variant="ghost" onPress={() => setPicking('office')} style={styles.flex} />
              <Button label={`Status: ${label(statuses, statusId)} ▾`} variant="ghost" onPress={() => setPicking('status')} style={styles.flex} />
            </View>
            {!!(error || notice) && <Text style={ui.error} accessibilityLiveRegion="polite">{error || notice}</Text>}
          </View>
        }
        ListEmptyComponent={
          rows && !error ? <Text style={ui.body}>{rows.length ? 'No Employees match.' : `No ${archived ? 'archived' : 'active'} Employees.`}</Text> : undefined
        }
        renderItem={({ item: e }) => (
          <View style={ui.card} testID={`employee-${e.name}`}>
            <Text style={[ui.heading, styles.name]}>{e.name}</Text>
            <Text style={ui.body}>{[e.office, e.status, e.position].filter(Boolean).join(' · ')}</Text>
            <View style={styles.row}>
              {archived ? (
                <>
                  <Button
                    label="Restore"
                    variant="ghost"
                    loading={busyId === e.id}
                    onPress={() => run(e.id, () => setEmployeeArchived(db, e.id, false))}
                    style={styles.flex}
                  />
                  <Button label="Delete permanently" variant="destructive" onPress={() => askDelete(e)} style={styles.flex} />
                </>
              ) : (
                <>
                  <Button
                    label="Edit"
                    variant="ghost"
                    onPress={() => router.push({ pathname: '/manage/employee', params: { id: e.id } })}
                    style={styles.flex}
                  />
                  <Button label="Archive" variant="ghost" loading={busyId === e.id} onPress={() => confirmArchive(e)} style={styles.flex} />
                </>
              )}
            </View>
          </View>
        )}
      />
      <OptionSheet
        visible={picking !== null}
        title={picking === 'office' ? 'Choose an Office' : 'Choose an Employment Status'}
        options={picking === 'office' ? offices : statuses}
        selected={picking === 'office' ? officeId : statusId}
        onSelect={picking === 'office' ? setOfficeId : setStatusId}
        onClose={() => setPicking(null)}
      />
      <ConfirmDelete
        visible={!!deleting}
        message={`Delete ${deleting?.name} for good? This cannot be undone.`}
        confirmText={deleting?.last ?? ''}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        busy={deleteBusy}
        error={deleteError}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: theme.space[2] },
  flex: { flex: 1 },
  gap: { marginBottom: theme.space[3] },
  name: { fontSize: theme.size.lg, marginBottom: theme.space[1] },
});
