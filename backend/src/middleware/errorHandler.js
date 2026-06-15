const logger = require('../../config/logger');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  // Anthropic API errors
  if (err?.status && err?.error?.type) {
    return res.status(502).json({
      error: 'AI service error. Please try again.',
      detail: err.error.message,
    });
  }

  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'An unexpected error occurred.',
  });
};

module.exports = errorHandler;
