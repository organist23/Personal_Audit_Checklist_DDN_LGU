import { displayName, splitName } from '../../src/data/names';

test('splits first, middle initial, and last name', () => {
  expect(splitName('JOANNE M. ESTRADA')).toEqual({ first: 'JOANNE', middle: 'M', last: 'ESTRADA', ext: '' });
});
test('keeps a two-word first name', () => {
  expect(splitName('MC GILL P. AGWAYAWAY')).toEqual({ first: 'MC GILL', middle: 'P', last: 'AGWAYAWAY', ext: '' });
});
test('handles an initial glued to the last name', () => {
  expect(splitName('BRENDALIE C.PARAGAS')).toEqual({ first: 'BRENDALIE', middle: 'C', last: 'PARAGAS', ext: '' });
});
test('reads a name extension after a comma', () => {
  expect(splitName('CIANO M. OLIPE, JR')).toEqual({ first: 'CIANO', middle: 'M', last: 'OLIPE', ext: 'JR.' });
});
test('keeps a two-word last name', () => {
  expect(splitName('IVY C. DELA CRUZ').last).toBe('DELA CRUZ');
});
test('without a middle initial the last word is the last name', () => {
  expect(splitName('KATHLEEN MAE DONATO')).toEqual({ first: 'KATHLEEN MAE', middle: '', last: 'DONATO', ext: '' });
});
test('displays names like the sample sheet', () => {
  expect(displayName({ first: 'JOANNE', middle: 'M', last: 'ESTRADA', ext: '' })).toBe('JOANNE M. ESTRADA');
  expect(displayName({ first: 'CIANO', middle: 'M', last: 'OLIPE', ext: 'JR.' })).toBe('CIANO M. OLIPE JR.');
  expect(displayName({ first: 'KATHLEEN MAE', middle: '', last: 'DONATO', ext: '' })).toBe('KATHLEEN MAE DONATO');
});
test('reads a name extension placed before the middle initial', () => {
  expect(splitName('SILVERIO JR. V. MAGDAY')).toEqual({ first: 'SILVERIO', middle: 'V', last: 'MAGDAY', ext: 'JR.' });
  expect(splitName('GAUDENCIO, JR. I. MAGALONG')).toEqual({ first: 'GAUDENCIO', middle: 'I', last: 'MAGALONG', ext: 'JR.' });
  expect(splitName('PERFECTO SR. JULIANO')).toEqual({ first: 'PERFECTO', middle: '', last: 'JULIANO', ext: 'SR.' });
});
