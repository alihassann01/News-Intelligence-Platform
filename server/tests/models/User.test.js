const mongoose = require('mongoose');
const User = require('../../src/models/User');

describe('User Model Validation', () => {
  beforeAll(async () => {
    // Connect to test database (will be configured later)
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  it('should create a valid user with all required fields', () => {
    const userData = {
      name: 'Ali Hassan',
      email: 'ali@example.com',
      password: 'password123',
      role: 'Reader'
    };
    const user = new User(userData);
    expect(user.name).toBe('Ali Hassan');
    expect(user.email).toBe('ali@example.com');
  });

  it('should fail without name', () => {
    const user = new User({ email: 'test@example.com', password: 'pass123' });
    const error = user.validateSync();
    expect(error.errors.name).toBeDefined();
  });

  it('should fail without email', () => {
    const user = new User({ name: 'Test', password: 'pass123' });
    const error = user.validateSync();
    expect(error.errors.email).toBeDefined();
  });

  it('should fail with invalid email format', () => {
    const user = new User({ name: 'Test', email: 'invalid-email', password: 'pass123' });
    const error = user.validateSync();
    expect(error.errors.email).toBeDefined();
  });

  it('should fail without password', () => {
    const user = new User({ name: 'Test', email: 'test@example.com' });
    const error = user.validateSync();
    expect(error.errors.password).toBeDefined();
  });

  it('should fail with password shorter than 6 characters', () => {
    const user = new User({ name: 'Test', email: 'test@example.com', password: '12345' });
    const error = user.validateSync();
    expect(error.errors.password).toBeDefined();
  });

  it('should default to Reader role', () => {
    const user = new User({ name: 'Test', email: 'test@example.com', password: 'pass123' });
    expect(user.role).toBe('Reader');
  });

  it('should fail with invalid role', () => {
    const user = new User({ name: 'Test', email: 'test@example.com', password: 'pass123', role: 'InvalidRole' });
    const error = user.validateSync();
    expect(error.errors.role).toBeDefined();
  });
});