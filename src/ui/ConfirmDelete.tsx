import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { ui } from './styles';
import { TextField } from './TextField';
import { theme } from './theme';

type Props = {
  visible: boolean;
  message: string;
  // The text the Admin must type, trimmed and in any letter case, before Delete is enabled.
  confirmText: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy: boolean;
  error: string;
};

// Permanent Delete dialog. Rendered only while open, so the typed text starts empty each time.
export function ConfirmDelete(props: Props) {
  return props.visible ? <Dialog {...props} /> : null;
}

function Dialog({ message, confirmText, onCancel, onConfirm, busy, error }: Props) {
  const [typed, setTyped] = useState('');
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <View style={[ui.card, styles.dialog]}>
          <Text style={styles.text}>{message}</Text>
          <TextField label={`Type ${confirmText} to confirm`} value={typed} onChangeText={setTyped} autoCapitalize="characters" />
          {!!error && <Text style={ui.error} accessibilityLiveRegion="polite">{error}</Text>}
          <View style={styles.bar}>
            <Button label="Cancel" variant="ghost" onPress={onCancel} style={{ flex: 1 }} />
            <Button
              label="Delete"
              variant="destructive"
              onPress={onConfirm}
              loading={busy}
              disabled={typed.trim().toUpperCase() !== confirmText.trim().toUpperCase()}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'center', padding: theme.space[4], backgroundColor: theme.color.scrim },
  dialog: { marginBottom: 0 },
  text: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.foreground, lineHeight: 24, marginBottom: theme.space[4] },
  bar: { flexDirection: 'row', gap: theme.space[2] },
});
