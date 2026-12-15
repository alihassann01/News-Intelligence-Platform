module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!node_modules/**'
  ],
  coveragePathIgnorePatterns: [
    '<rootDir>/src/server.js',
    '<rootDir>/src/config/',
    // Notification model (Week 5 scope — not yet wired to endpoints)
    '<rootDir>/src/models/Notification.js',
    // Feed fetcher makes real HTTP calls — integration tested via ingest route
    '<rootDir>/src/services/feedFetcher.js',
    // Ingestion service is integration-level
    '<rootDir>/src/services/ingestionService.js',
    '<rootDir>/scripts/'
  ],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    }
  }
};
