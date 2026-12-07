import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { theme } from './theme';

type Props = TextInputProps & { label: string; error?: string };

export function TextField({ label, error, style, ...input }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.color.mutedForeground}
        autoCapitalize="none"
        style={[styles.input, !!error && { borderColor: theme.color.destructive }, style]}
        {...input}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: theme.space[4] },
  label: { fontFamily: theme.font.bold, fontSize: theme.size.sm, color: theme.color.secondary, marginBottom: theme.space[1] },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.card,
    paddingHorizontal: theme.space[3],
    fontFamily: theme.font.regular,
    fontSize: theme.size.md,
    color: theme.color.foreground,
  },
  error: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.destructive, marginTop: theme.space[1] },
});
