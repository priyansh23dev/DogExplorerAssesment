module.exports = {
  preset: '@react-native/jest-preset',
  testMatch: ['<rootDir>/src/tests/**/*.test.ts?(x)'],
  // Redux Toolkit and its dependencies ship ES modules that Jest must transpile.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|@reduxjs/toolkit|immer|redux|redux-thunk|reselect|react-redux)/)',
  ],
};
