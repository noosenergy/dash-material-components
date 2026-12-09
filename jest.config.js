module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  // Images are inlined by webpack: use a stub data URI instead
  moduleNameMapper: {'\\.png$': '<rootDir>/src/tests/pngStub.js'}
  // Add other Jest configuration as needed
};
