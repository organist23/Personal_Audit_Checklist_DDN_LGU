import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { recoverPassword } from '../data/auth';
import { useSession } from '../data/DbProvider';
import { Button } from '../ui/Button';
import { ui } from '../ui/styles';
import { TextField } from '../ui/TextField';

type Form = { username: string; code: string; password: string; confirm: string };

export default function ForgotPassword() {
  const { db, setPendingCode } = useSession();
  const [form, setForm] = useState<Form>({ username: '', code: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<'code' | 'password' | 'confirm', string>>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const running = useRef(false);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setFailure('');
    setErrors({});
    try {
      const r = await recoverPassword(db, form);
      if (!r.ok) return setErrors(r.errors);
      setPendingCode({ code: r.recoveryCode, adminId: r.adminId, forName: null });
    } catch {
      setFailure('Could not save. Try again.');
    } finally {
      running.current = false;
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={ui.screen} keyboardShouldPersistTaps="handled">
        <Text style={ui.heading} accessibilityRole="header">Set a new password</Text>
        <Text style={ui.body}>Enter your username and the Recovery Code you wrote down.</Text>
        {!!errors.code && <Text style={ui.error} accessibilityLiveRegion="polite">{errors.code}</Text>}
        <TextField label="Username" value={form.username} onChangeText={set('username')} />
        <TextField label="Recovery Code" value={form.code} onChangeText={set('code')} autoCapitalize="characters" />
        <TextField label="New password" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry />
        <TextField label="Confirm new password" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry />
        {!!failure && <Text style={ui.error} accessibilityLiveRegion="polite">{failure}</Text>}
        <Button label="Set new password" onPress={submit} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
