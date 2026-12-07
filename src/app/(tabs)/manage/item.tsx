import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView } from 'react-native';
import { useSession } from '../../../data/DbProvider';
import { listItems, saveItem, type ListTable } from '../../../data/manage';
import { Button } from '../../../ui/Button';
import { ui } from '../../../ui/styles';
import { TextField } from '../../../ui/TextField';

// Add or rename an Office or an Employment Status.
export default function Item() {
  const { db } = useSession();
  const params = useLocalSearchParams<{ table: ListTable; id?: string }>();
  const table: ListTable = params.table === 'offices' ? 'offices' : 'employment_statuses';
  const id = params.id ? Number(params.id) : undefined;
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([listItems(db, table, false), listItems(db, table, true)])
      .then(([a, b]) => setName([...a, ...b].find((i) => i.id === id)?.name ?? ''))
      .catch(() => setError('Could not load. Try again.'));
  }, [db, table, id]);

  async function save() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const r = await saveItem(db, table, { id, name });
      if (!r.ok) return setError(r.error);
      Alert.alert(`${table === 'offices' ? 'Office' : 'Employment Status'} ${id ? 'renamed' : 'added'}`);
      router.back();
    } catch {
      setError('Could not save. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={ui.screen} keyboardShouldPersistTaps="handled">
        <TextField label="Name" value={name} onChangeText={setName} error={error} autoCapitalize="characters" />
        <Button label="Save" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
