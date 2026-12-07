import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { theme } from './theme';

export type Option = { id: number | null; label: string };

type Props = {
  visible: boolean;
  title: string;
  options: Option[];
  selected: number | null;
  onSelect: (id: number | null) => void;
  onClose: () => void;
};

// Bottom sheet with one radio list, for the Office filters.
export function OptionSheet({ visible, title, options, selected, onSelect, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.sheet}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <ScrollView accessibilityRole="radiogroup" style={{ maxHeight: 420 }}>
          {options.map((o) => {
            const on = o.id === selected;
            return (
              <Pressable
                key={String(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={o.label}
                onPress={() => {
                  onSelect(o.id);
                  onClose();
                }}
                style={[styles.option, on && styles.optionOn]}
              >
                <Text style={[styles.optionText, on && { color: theme.color.onAccent }]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Button label="Close" variant="ghost" onPress={onClose} style={{ marginTop: theme.space[3] }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: theme.color.scrim },
  sheet: {
    backgroundColor: theme.color.card,
    borderTopLeftRadius: theme.radius.md,
    borderTopRightRadius: theme.radius.md,
    padding: theme.space[4],
  },
  title: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.foreground, marginBottom: theme.space[3] },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: theme.space[4],
    borderRadius: theme.radius.sm,
    marginBottom: theme.space[1],
    backgroundColor: theme.color.background,
  },
  optionOn: { backgroundColor: theme.color.accent },
  optionText: { fontFamily: theme.font.bold, fontSize: theme.size.md, color: theme.color.foreground },
});
