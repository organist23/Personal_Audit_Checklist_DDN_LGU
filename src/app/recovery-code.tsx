import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../data/DbProvider';
import { Button } from '../ui/Button';
import { ui } from '../ui/styles';
import { theme } from '../ui/theme';

export default function RecoveryCode() {
  const { pendingCode, setPendingCode } = useSession();
  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <Text style={ui.heading} accessibilityRole="header">Your Recovery Code</Text>
      <Text style={ui.body}>
        Write this code down and keep it safe. It is the only way to set a new password if you forget yours. It will not be
        shown again.
      </Text>
      <View style={[ui.card, styles.codeBox]}>
        <Text style={styles.code} selectable>{pendingCode}</Text>
      </View>
      <Button label="I wrote it down" onPress={() => setPendingCode(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  codeBox: { alignItems: 'center', paddingVertical: theme.space[5] },
  code: { fontFamily: theme.font.bold, fontSize: 28, letterSpacing: 2, color: theme.color.foreground },
});
