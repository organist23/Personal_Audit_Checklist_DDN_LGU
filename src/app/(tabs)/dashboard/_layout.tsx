import { Stack } from 'expo-router';
import { headerOptions } from '../../../ui/nav';

export default function DashboardLayout() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Dashboard' }} />
      <Stack.Screen name="names" options={{ title: 'Employees' }} />
    </Stack>
  );
}
