import { Tabs } from 'expo-router';
import { headerOptions } from '../../ui/nav';
import { theme } from '../../ui/theme';

// Text-only tabs, as in mockup.html.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
        tabBarActiveTintColor: theme.color.accent,
        tabBarInactiveTintColor: theme.color.mutedForeground,
        tabBarLabelStyle: { fontFamily: theme.font.bold, fontSize: theme.size.sm },
        tabBarStyle: { minHeight: 56 },
        sceneStyle: { backgroundColor: theme.color.background },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Dashboard', headerShown: false }} />
      <Tabs.Screen name="checklists" options={{ title: 'Checklists', headerShown: false }} />
      <Tabs.Screen name="manage" options={{ title: 'Manage', headerShown: false }} />
      <Tabs.Screen name="account" options={{ title: 'Account', headerShown: false }} />
    </Tabs>
  );
}
