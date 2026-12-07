const preset = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  // jest-expo's list, plus @noble (ESM-only).
  transformIgnorePatterns: preset.transformIgnorePatterns.map((p, i) => (i === 0 ? p.replace('standard-navigation', 'standard-navigation|@noble') : p)),
};
