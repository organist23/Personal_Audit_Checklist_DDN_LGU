import { router } from 'expo-router';
import { ScrollView } from 'react-native';
import { Button } from '../../../ui/Button';
import { ui } from '../../../ui/styles';

// The Checklist list (US-11) arrives in Phase 2.
export default function Checklists() {
  return (
    <ScrollView contentContainerStyle={ui.screen}>
      <Button label="+ New checklist" onPress={() => router.push('/checklists/new')} />
    </ScrollView>
  );
}
