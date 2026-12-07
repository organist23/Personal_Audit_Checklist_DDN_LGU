import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { login } from '../data/auth';
import { useSession } from '../data/DbProvider';
import { Button } from '../ui/Button';
import { ui } from '../ui/styles';
import { TextField } from '../ui/TextField';
import { theme } from '../ui/theme';

export default function Login() {
  const { db, refresh } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function submit() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await login(db, username, password);
      if (!r.ok) return setError(r.error);
      await refresh();
    } catch {
      setError('Could not log in. Try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={ui.screen} keyboardShouldPersistTaps="handled">
        <Text style={ui.heading} accessibilityRole="header">Log in</Text>
        {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
        <TextField label="Username" value={username} onChangeText={setUsername} />
        <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={submit} />
        <Button label="Log in" onPress={submit} loading={busy} />
        <Button label="Forgot password?" variant="ghost" onPress={() => router.push('/forgot-password')} style={{ marginTop: theme.space[3] }} />
        <Text style={{ marginTop: 'auto', paddingTop: theme.space[4], textAlign: 'center', fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.mutedForeground }}>
          © 2026 Keiphil Guimba
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
