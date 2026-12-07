import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { ui } from '../../../ui/styles';

// Filled in by Task 7 (US-10).
export default function ChecklistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={ui.screen}>
      <Text style={ui.body}>Checklist {id}</Text>
    </View>
  );
}
