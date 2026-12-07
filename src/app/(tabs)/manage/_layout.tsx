import { Stack } from 'expo-router';
import { headerOptions } from '../../../ui/nav';

export default function ManageLayout() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Manage' }} />
      <Stack.Screen
        name="item"
        options={({ route }) => ({ title: (route.params as { table?: string })?.table === 'offices' ? 'Office' : 'Employment Status' })}
      />
      <Stack.Screen name="employee" options={{ title: 'Employee' }} />
    </Stack>
  );
}
