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
    '<rootDir>/src/models/Notification.js'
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
