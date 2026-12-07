import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../ui/Button';
import { EmployeeList } from '../../../ui/EmployeeList';
import { ItemList } from '../../../ui/ItemList';
import { theme } from '../../../ui/theme';

const SECTIONS = ['Employees', 'Offices', 'Statuses'] as const;

export default function Manage() {
  const [section, setSection] = useState<(typeof SECTIONS)[number]>('Employees');
  const [archived, setArchived] = useState(false);
  return (
    <View style={styles.screen}>
      <View style={styles.controls}>
        <View style={styles.row}>
          {SECTIONS.map((s) => (
            <Button key={s} label={s} variant={s === section ? 'primary' : 'ghost'} onPress={() => setSection(s)} style={styles.flex} />
          ))}
        </View>
        <View style={styles.row}>
          <Button label="Active" variant={archived ? 'ghost' : 'primary'} onPress={() => setArchived(false)} style={styles.flex} />
          <Button label="Archived" variant={archived ? 'primary' : 'ghost'} onPress={() => setArchived(true)} style={styles.flex} />
        </View>
      </View>
      {section === 'Employees' ? (
        <EmployeeList archived={archived} />
      ) : (
        <ItemList key={section} table={section === 'Offices' ? 'offices' : 'employment_statuses'} archived={archived} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.background },
  controls: { paddingHorizontal: theme.space[4], paddingTop: theme.space[3], gap: theme.space[2] },
  row: { flexDirection: 'row', gap: theme.space[2] },
  flex: { flex: 1 },
});
