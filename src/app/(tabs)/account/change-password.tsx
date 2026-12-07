import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { changePassword } from '../../../data/auth';
import { useSession } from '../../../data/DbProvider';
import { Button } from '../../../ui/Button';
import { ui } from '../../../ui/styles';
import { TextField } from '../../../ui/TextField';

type Form = { current: string; password: string; confirm: string };

export default function ChangePassword() {
  const { db, admin } = useSession();
  const [form, setForm] = useState<Form>({ current: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const busy = useRef(false);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    if (busy.current || !admin) return;
    busy.current = true;
    setSaving(true);
    setFailure('');
    setErrors({});
    try {
      const r = await changePassword(db, admin.id, form.current, form.password, form.confirm);
      if (!r.ok) return setErrors(r.errors);
      Alert.alert('Password changed');
      router.back();
    } catch {
      setFailure('Could not save. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={ui.screen} keyboardShouldPersistTaps="handled">
        <TextField label="Current password" value={form.current} onChangeText={set('current')} error={errors.current} secureTextEntry />
        <TextField label="New password" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry />
        <TextField label="Confirm new password" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry />
        {!!failure && <Text style={ui.error} accessibilityLiveRegion="polite">{failure}</Text>}
        <Button label="Save" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
