import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { logout } from '../../data/auth';
import { useSession } from '../../data/DbProvider';
import { Button } from '../../ui/Button';
import { ui } from '../../ui/styles';

export default function Account() {
  const { db, admin, refresh } = useSession();
  const [busy, setBusy] = useState(false);

  async function doLogout() {
    setBusy(true);
    await logout(db);
    await refresh();
  }

  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <View style={ui.card}>
        <Text style={ui.heading}>{admin?.fullName}</Text>
        <Text style={[ui.body, { marginBottom: 0 }]}>Username: {admin?.username}</Text>
      </View>
      <Button label="Log out" variant="ghost" onPress={doLogout} loading={busy} />
    </ScrollView>
  );
}
