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

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const response = err.code === 11000
    ? [409, 'DuplicateKeyError', 'A record with those values already exists']
    : parserResponses[err.type] ?? errorResponses[err.name];
  const [status, error, message = err.message] = response ??
    [500, 'InternalServerError', 'An unexpected error occurred'];

  if (status >= 500) console.error('API request failed', { status, error });
  res.status(status).json({ error, message });
};

module.exports = errorHandler;
