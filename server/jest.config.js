module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!node_modules/**'
  ],
  coveragePathIgnorePatterns: [
    // Process entry point and DB bootstrap (integration-level, not unit tested)
    '<rootDir>/src/server.js',
    '<rootDir>/src/config/',
    // Models not yet used by any endpoint (Weeks 3-5 scope)
    '<rootDir>/src/models/Article.js',
    '<rootDir>/src/models/Claim.js',
    '<rootDir>/src/models/Story.js',
    '<rootDir>/src/models/Notification.js',
    // Feed fetcher makes real HTTP calls — tested via integration, not unit
    '<rootDir>/src/services/feedFetcher.js',
    // Ingestion service is integration-level (covered by stories route tests)
    '<rootDir>/src/services/ingestionService.js',
    // Seed script is a one-off CLI tool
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
