module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  setupFiles: ['<rootDir>/jest.env.cjs'],
  clearMocks: true,
  testTimeout: 30000,
  maxWorkers: 1,
};
