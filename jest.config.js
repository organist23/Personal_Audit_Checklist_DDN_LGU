const preset = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  // A cold transform cache makes the first screen tests take far longer than Jest's 5 s default.
  testTimeout: 30000,
  // jest-expo's list, plus @noble (ESM-only).
  transformIgnorePatterns: preset.transformIgnorePatterns.map((p, i) => (i === 0 ? p.replace('standard-navigation', 'standard-navigation|@noble') : p)),
};
