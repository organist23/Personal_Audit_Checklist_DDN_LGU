import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { listAdmins, resetPassword } from '../../../data/auth';
import { useSession } from '../../../data/DbProvider';
import { Button } from '../../../ui/Button';
import { ui } from '../../../ui/styles';
import { TextField } from '../../../ui/TextField';

export default function ResetPassword() {
  const { db, setPendingCode, unsaved } = useSession();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const [name, setName] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'password' | 'confirm', string>>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const busy = useRef(false);

  useEffect(() => {
    listAdmins(db)
      .then((rows) => setName(rows.find((r) => r.id === id)?.fullName ?? null))
      .catch(() => setFailure('Could not load the Admin.'));
  }, [db, id]);

  async function reset() {
    if (busy.current || !name) return;
    busy.current = true;
    setSaving(true);
    setFailure('');
    setErrors({});
    try {
      const r = await resetPassword(db, id, password, confirm);
      if (!r.ok) return setErrors(r.errors);
      setPendingCode({ code: r.recoveryCode, adminId: id, forName: name });
    } catch {
      setFailure('Could not save. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  // The Recovery Code that follows closes the tabs, and any Checklist with unsaved marks with them.
  function confirmReset() {
    const lost = unsaved.current ? ' Marks you have not saved will be lost.' : '';
    Alert.alert(`Reset the password of ${name}?`, `Their old password and Recovery Code stop working.${lost}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: reset },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={ui.screen} keyboardShouldPersistTaps="handled">
        {!!name && <Text style={ui.body}>Set a new password for {name}.</Text>}
        <TextField label="New password" value={password} onChangeText={setPassword} error={errors.password} secureTextEntry />
        <TextField label="Confirm new password" value={confirm} onChangeText={setConfirm} error={errors.confirm} secureTextEntry />
        {!!failure && <Text style={ui.error} accessibilityLiveRegion="polite">{failure}</Text>}
        <Button label="Save" onPress={confirmReset} loading={saving} disabled={!name} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
