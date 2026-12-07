import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { createFirstAdmin, type AdminInput } from '../data/auth';
import { useSession } from '../data/DbProvider';
import { Button } from '../ui/Button';
import { ui } from '../ui/styles';
import { TextField } from '../ui/TextField';

export default function CreateAdmin() {
  const { db, refresh, setPendingCode } = useSession();
  const [form, setForm] = useState<AdminInput>({ fullName: '', username: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof AdminInput, string>>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const busy = useRef(false);
  const set = (k: keyof AdminInput) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFailure('');
    try {
      const r = await createFirstAdmin(db, form);
      if (!r.ok) return setErrors(r.errors);
      setPendingCode({ code: r.recoveryCode, adminId: r.adminId, forName: null });
      await refresh();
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
        <Text style={ui.heading} accessibilityRole="header">Create first Admin</Text>
        <Text style={ui.body}>This account protects the app. You can add more Admins later.</Text>
        <TextField label="Full name" value={form.fullName} onChangeText={set('fullName')} error={errors.fullName} autoCapitalize="words" />
        <TextField label="Username" value={form.username} onChangeText={set('username')} error={errors.username} />
        <TextField label="Password" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry />
        <TextField label="Confirm password" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry />
        {!!failure && <Text style={ui.error} accessibilityLiveRegion="polite">{failure}</Text>}
        <Button label="Save" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
