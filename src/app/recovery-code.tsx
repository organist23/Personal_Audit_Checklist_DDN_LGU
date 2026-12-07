import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../data/DbProvider';
import { Button } from '../ui/Button';
import { ui } from '../ui/styles';
import { theme } from '../ui/theme';

export default function RecoveryCode() {
  const { pendingCode, confirmCode, admin } = useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  if (!pendingCode) return null;
  // Logged out with your own code means it came from Forgot password.
  const title = pendingCode.forName ? `Recovery Code for ${pendingCode.forName}` : admin ? 'Your Recovery Code' : 'Your new Recovery Code';
  const who = pendingCode.forName ? `Give this code to ${pendingCode.forName}.` : 'Write this code down and keep it safe.';

  async function done() {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setError('');
    try {
      await confirmCode();
      // A code given to another Admin was made on the Account tab: go back there.
      if (pendingCode?.forName) router.replace('/account');
    } catch {
      setError('Could not save. Try again.');
    } finally {
      running.current = false;
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <Text style={ui.heading} accessibilityRole="header">{title}</Text>
      <Text style={ui.body}>
        {who} It is the only way to set a new password if the password is forgotten. It will not be shown again.
      </Text>
      <View style={[ui.card, styles.codeBox]}>
        <Text style={styles.code} selectable>{pendingCode.code}</Text>
      </View>
      {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
      <Button label="I wrote it down" onPress={done} loading={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  codeBox: { alignItems: 'center', paddingVertical: theme.space[5] },
  code: { fontFamily: theme.font.bold, fontSize: 28, letterSpacing: 2, color: theme.color.foreground },
});
