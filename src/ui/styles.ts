import { StyleSheet } from 'react-native';
import { theme } from './theme';

// Screen-level text and layout shared by every screen.
export const ui = StyleSheet.create({
  screen: { flexGrow: 1, padding: theme.space[4], backgroundColor: theme.color.background },
  heading: { fontFamily: theme.font.bold, fontSize: 22, color: theme.color.foreground, marginBottom: theme.space[2] },
  body: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.secondary, marginBottom: theme.space[4], lineHeight: 24 },
  error: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.destructive, marginBottom: theme.space[3] },
  card: {
    backgroundColor: theme.color.card,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    padding: theme.space[4],
    marginBottom: theme.space[3],
  },
});
