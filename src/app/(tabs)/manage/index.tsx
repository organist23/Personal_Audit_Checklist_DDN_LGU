import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../../../data/DbProvider';
import { deleteItem, itemInUse, listItems, moveItem, setItemArchived, type ListItem, type ListTable } from '../../../data/manage';
import { Button } from '../../../ui/Button';
import { ConfirmDelete } from '../../../ui/ConfirmDelete';
import { ui } from '../../../ui/styles';
import { theme } from '../../../ui/theme';

const SECTIONS: { table: ListTable; label: string; noun: string }[] = [
  { table: 'offices', label: 'Offices', noun: 'Office' },
  { table: 'employment_statuses', label: 'Statuses', noun: 'Employment Status' },
];

export default function Manage() {
  const { db } = useSession();
  const [section, setSection] = useState(SECTIONS[0]);
  const [archived, setArchived] = useState(false);
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [error, setError] = useState('');
  // A message that leaves the list on screen, such as why an item cannot be deleted.
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<ListItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const running = useRef(false);

  const load = useCallback(
    () =>
      listItems(db, section.table, archived)
        .then(setItems)
        .catch(() => setError('Could not load the list.')),
    [db, section, archived],
  );
  useFocusEffect(
    useCallback(() => {
      setError('');
      setNotice('');
      load();
    }, [load]),
  );

  // One change at a time: each runs, then the list reloads.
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

  function confirmArchive(item: ListItem) {
    Alert.alert(`Archive ${item.name}?`, 'It is hidden from new Checklists. Past Checklists keep it.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Archive', style: 'destructive', onPress: () => run(item.id, () => setItemArchived(db, section.table, item.id, true)) },
    ]);
  }

  // Something still uses the item: say so and open no dialog.
  async function askDelete(item: ListItem) {
    setNotice('');
    try {
      const inUse = await itemInUse(db, section.table, item.id);
      if (inUse) return setNotice(inUse);
      setDeleteError('');
      setDeleting(item);
    } catch {
      setNotice('Could not check this item. Try again.');
    }
  }

  async function remove() {
    if (!deleting || running.current) return;
    running.current = true;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      const r = await deleteItem(db, section.table, deleting.id);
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

  const isStatus = section.table === 'employment_statuses';
  return (
    <>
      <FlatList
        data={error ? [] : (items ?? [])}
        keyExtractor={(i) => String(i.id)}
        // Offices and Statuses are short lists: draw them all so the last one added is on screen.
        initialNumToRender={60}
        contentContainerStyle={ui.screen}
        ListHeaderComponent={
          <View>
            <View style={styles.row}>
              {SECTIONS.map((s) => (
                <Button
                  key={s.table}
                  label={s.label}
                  variant={s === section ? 'primary' : 'ghost'}
                  onPress={() => setSection(s)}
                  style={styles.flex}
                />
              ))}
            </View>
            <View style={styles.row}>
              <Button label="Active" variant={archived ? 'ghost' : 'primary'} onPress={() => setArchived(false)} style={styles.flex} />
              <Button label="Archived" variant={archived ? 'primary' : 'ghost'} onPress={() => setArchived(true)} style={styles.flex} />
            </View>
            {!archived && (
              <Button
                label={`+ New ${section.noun}`}
                onPress={() => router.push({ pathname: '/manage/item', params: { table: section.table } })}
                style={styles.gap}
              />
            )}
            {!!(error || notice) && <Text style={ui.error} accessibilityLiveRegion="polite">{error || notice}</Text>}
          </View>
        }
        ListEmptyComponent={
          items && !error ? <Text style={ui.body}>{`No ${archived ? 'archived' : 'active'} ${section.label === 'Offices' ? 'Offices' : 'Employment Statuses'}.`}</Text> : undefined
        }
        renderItem={({ item, index }) => (
          <View style={ui.card} testID={`item-${item.name}`}>
            <Text style={[ui.heading, styles.name]}>{item.name}</Text>
            {isStatus && !archived && (
              <View style={styles.row}>
                <Button
                  label="Move up"
                  variant="ghost"
                  disabled={index === 0 || busyId !== null}
                  onPress={() => run(item.id, () => moveItem(db, section.table, item.id, -1))}
                  style={styles.flex}
                />
                <Button
                  label="Move down"
                  variant="ghost"
                  disabled={index === (items?.length ?? 0) - 1 || busyId !== null}
                  onPress={() => run(item.id, () => moveItem(db, section.table, item.id, 1))}
                  style={styles.flex}
                />
              </View>
            )}
            <View style={[styles.row, { marginBottom: 0 }]}>
              {archived ? (
                <>
                  <Button
                    label="Restore"
                    variant="ghost"
                    loading={busyId === item.id}
                    onPress={() => run(item.id, () => setItemArchived(db, section.table, item.id, false))}
                    style={styles.flex}
                  />
                  <Button label="Delete permanently" variant="destructive" onPress={() => askDelete(item)} style={styles.flex} />
                </>
              ) : (
                <>
                  <Button
                    label="Rename"
                    variant="ghost"
                    onPress={() => router.push({ pathname: '/manage/item', params: { table: section.table, id: item.id } })}
                    style={styles.flex}
                  />
                  <Button label="Archive" variant="ghost" loading={busyId === item.id} onPress={() => confirmArchive(item)} style={styles.flex} />
                </>
              )}
            </View>
          </View>
        )}
      />
      <ConfirmDelete
        visible={!!deleting}
        message={`Delete ${deleting?.name} for good? This cannot be undone.`}
        confirmText={deleting?.name ?? ''}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
        busy={deleteBusy}
        error={deleteError}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: theme.space[2], marginBottom: theme.space[3] },
  flex: { flex: 1 },
  gap: { marginBottom: theme.space[3] },
  name: { fontSize: theme.size.lg },
});
