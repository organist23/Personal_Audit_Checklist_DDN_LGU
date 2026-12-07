import { Stack } from 'expo-router';
import { headerOptions } from '../../../ui/nav';

export default function ChecklistsLayout() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Checklists' }} />
      <Stack.Screen name="new" options={{ title: 'New checklist' }} />
      <Stack.Screen name="[id]" options={{ title: 'Checklist' }} />
    </Stack>
  );
}
