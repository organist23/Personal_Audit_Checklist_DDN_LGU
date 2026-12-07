import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { logout } from '../../data/auth';
import { useSession } from '../../data/DbProvider';
import { Button } from '../../ui/Button';
import { ui } from '../../ui/styles';

export default function Account() {
  const { db, admin, refresh, unsaved } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function doLogout() {
    setBusy(true);
    setError('');
    try {
      await logout(db);
      await refresh();
    } catch {
      setError('Could not log out. Try again.');
      setBusy(false);
    }
  }

  // Logging out removes the tabs, which skips the Checklist's own "Discard changes?" guard.
  function confirmLogout() {
    if (!unsaved.current) return doLogout();
    Alert.alert('Discard changes?', 'Marks you have not saved will be lost.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: doLogout },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <View style={ui.card}>
        <Text style={ui.heading}>{admin?.fullName}</Text>
        <Text style={[ui.body, { marginBottom: 0 }]}>Username: {admin?.username}</Text>
      </View>
      {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
      <Button label="Log out" variant="ghost" onPress={confirmLogout} loading={busy} />
    </ScrollView>
  );
}
