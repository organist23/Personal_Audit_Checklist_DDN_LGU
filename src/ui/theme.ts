// Values from design-system/personnel-audit-checklist/MASTER.md.
export const theme = {
  color: {
    primary: '#0F172A',
    onPrimary: '#FFFFFF',
    secondary: '#334155',
    accent: '#0369A1',
    onAccent: '#FFFFFF',
    background: '#F8FAFC',
    foreground: '#020617',
    card: '#FFFFFF',
    muted: '#E8ECF1',
    mutedForeground: '#475569',
    border: '#E2E8F0',
    // primary at 50%, behind bottom sheets.
    scrim: 'rgba(15, 23, 42, 0.5)',
    destructive: '#DC2626',
    onDestructive: '#FFFFFF',
    mark: {
      P: '#15803D',
      A: '#DC2626',
      TO: '#0369A1',
      PLS: '#B45309',
      LEAVE: '#7E22CE',
      OFFSET: '#0F766E',
    },
  },
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32 },
  radius: { sm: 6, md: 10 },
  font: { regular: 'AtkinsonHyperlegible_400Regular', bold: 'AtkinsonHyperlegible_700Bold' },
  size: { sm: 13, md: 16, lg: 18 },
} as const;
