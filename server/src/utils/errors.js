class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NotFoundError';
  }
}

class DuplicateArticleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DuplicateArticleError';
  }
}

class ExternalServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ExternalServiceError';
  }
}

module.exports = {
  ValidationError,
  NotFoundError,
  DuplicateArticleError,
  ExternalServiceError
};