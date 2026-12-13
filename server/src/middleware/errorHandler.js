const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let errorName = 'InternalServerError';

  // Custom error classes
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorName = err.name;
  } else if (err.name === 'UnauthorizedError') {
    statusCode = 401;
    errorName = err.name;
  } else if (err.name === 'ForbiddenError') {
    statusCode = 403;
    errorName = err.name;
  } else if (err.name === 'NotFoundError') {
    statusCode = 404;
    errorName = err.name;
  } else if (err.name === 'DuplicateArticleError') {
    statusCode = 409;
    errorName = err.name;
  } else if (err.name === 'ExternalServiceError') {
    statusCode = 502;
    errorName = err.name;
  } else if (err.name === 'RateLimitError') {
    statusCode = 429;
    errorName = err.name;
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    errorName = 'DuplicateKeyError';
  }

  // Log error
  console.error(err);

  // Send response
  const response = {
    error: errorName,
    message: err.message
  };

  // Include stack trace in development
  if (process.env.NODE_ENV === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = errorHandler;