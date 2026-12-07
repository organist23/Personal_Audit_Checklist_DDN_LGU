import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from './theme';

type Props = {
  label: string;
  // What a screen reader says when the visible label is shortened.
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'destructive';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, accessibilityLabel, onPress, variant = 'primary', loading, disabled, style }: Props) {
  const fg = variant === 'ghost' ? theme.color.accent : theme.color.onAccent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[variant], (disabled || pressed) && { opacity: 0.7 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.text, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.space[4],
  },
  primary: { backgroundColor: theme.color.accent },
  destructive: { backgroundColor: theme.color.destructive },
  ghost: { backgroundColor: theme.color.card, borderWidth: 1.5, borderColor: theme.color.accent },
  text: { fontFamily: theme.font.bold, fontSize: theme.size.md },
});
