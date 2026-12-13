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
    // Models not yet wired to endpoints (Weeks 5-6)
    '<rootDir>/src/models/Article.js',
    '<rootDir>/src/models/Story.js',
    '<rootDir>/src/models/Notification.js',
    // Feed fetcher makes real HTTP calls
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
