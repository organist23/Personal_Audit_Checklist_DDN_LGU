import type { CountKey } from '../data/dashboard';
import { theme } from './theme';

// Dashboard count labels and colors, in mockup.html order.
export const COUNTS: { key: CountKey; label: string; color: string }[] = [
  { key: 'P', label: 'Present', color: theme.color.mark.P },
  { key: 'A', label: 'Absent', color: theme.color.mark.A },
  { key: 'LATE', label: 'Late/UT', color: theme.color.secondary },
  { key: 'TO', label: 'TO', color: theme.color.mark.TO },
  { key: 'PLS', label: 'PLS', color: theme.color.mark.PLS },
  { key: 'LEAVE', label: 'Leave', color: theme.color.mark.LEAVE },
  { key: 'OFFSET', label: 'Offset', color: theme.color.mark.OFFSET },
  { key: 'UNMARKED', label: 'Unmarked', color: theme.color.mutedForeground },
];
export const countLabel = (key: CountKey) => COUNTS.find((c) => c.key === key)!.label;
