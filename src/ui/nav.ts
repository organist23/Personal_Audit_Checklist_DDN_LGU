import { theme } from './theme';

// Navy header from MASTER.md "App Rules", shared by every navigator.
export const headerOptions = {
  headerStyle: { backgroundColor: theme.color.primary },
  headerTintColor: theme.color.onPrimary,
  headerTitleStyle: { fontFamily: theme.font.bold },
  contentStyle: { backgroundColor: theme.color.background },
} as const;
