const { AppError } = require("../lib/errors");
const logger = require("../lib/logger");

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, "NOT_FOUND"));
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const isOperational = err instanceof AppError || err.isOperational;
  const statusCode = err.statusCode || 500;
  const code = err.code || "INTERNAL_ERROR";

  if (!isOperational) {
    logger.error("unhandled_error", {
      message: err.message,
      stack: err.stack,
      method: req.method,
      path: req.originalUrl,
    });
  } else if (statusCode >= 500) {
    logger.error("operational_error", {
      message: err.message,
      code,
      method: req.method,
      path: req.originalUrl,
    });
  }

  const payload = {
    success: false,
    message: isOperational ? err.message : "Internal server error",
    code,
  };

  if (process.env.NODE_ENV !== "production" && !isOperational && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
