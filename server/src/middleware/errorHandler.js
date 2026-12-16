const SecurityEvent = require('../models/SecurityEvent');
const { InvalidCredentialsError } = require('../utils/errors');

const errorResponses = {
  ValidationError: [400, 'ValidationError'],
  UnauthorizedError: [401, 'UnauthorizedError'],
  ForbiddenError: [403, 'ForbiddenError'],
  NotFoundError: [404, 'NotFoundError'],
  DuplicateArticleError: [409, 'DuplicateArticleError'],
  ConflictError: [409, 'ConflictError'],
  ServiceUnavailableError: [503, 'ServiceUnavailableError'],
  RateLimitError: [429, 'RateLimitError'],
  ExternalServiceError: [502, 'ExternalServiceError', 'Could not load the external news source'],
  CastError: [400, 'ValidationError', 'Invalid request value']
};

const parserResponses = {
  'entity.parse.failed': [400, 'ValidationError', 'Malformed JSON request body'],
  'entity.too.large': [413, 'PayloadTooLargeError', 'Request body is too large'],
  'charset.unsupported': [415, 'UnsupportedMediaTypeError', 'Unsupported request character set'],
  'encoding.unsupported': [415, 'UnsupportedMediaTypeError', 'Unsupported request encoding']
};

const errorHandler = async (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const response = err.code === 11000
    ? [409, 'DuplicateKeyError', 'A record with those values already exists']
    : parserResponses[err.type] ?? errorResponses[err.name];
  const [status, error, message = err.message] = response ??
    [500, 'InternalServerError', 'An unexpected error occurred'];

  if (err instanceof InvalidCredentialsError || status === 403) {
    try {
      const route = req.route?.path;
      await SecurityEvent.create({
        type: err instanceof InvalidCredentialsError ? 'failed-login' : 'access-denied',
        requestId: req.requestId,
        route: (req.baseUrl || '') + (typeof route === 'string' ? route : '') || '/api',
        method: req.method
      });
    } catch {
      console.error('Could not record security event', { requestId: req.requestId });
    }
  }
  if (status >= 500) console.error('API request failed', { status, error, requestId: req.requestId });
  res.status(status).json({ error, message });
};

module.exports = errorHandler;
