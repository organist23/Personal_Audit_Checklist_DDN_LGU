module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  // jest-expo's list plus @noble (ESM-only).
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@noble/.*)',
  ],
};
