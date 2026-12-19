const logger = require("../lib/logger");

function shouldSkipLog(req) {
  if (process.env.LOG_HTTP === "false") return true;
  const skipHealth = process.env.LOG_HTTP_SKIP_HEALTH !== "false";
  if (skipHealth && (req.path === "/health" || req.path === "/api/health")) {
    return true;
  }
  return false;
}

function requestLogger(req, res, next) {
  if (shouldSkipLog(req)) {
    return next();
  }

  const start = Date.now();

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const meta = {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs,
      ip: req.ip,
    };
    if (req.user?.id) {
      meta.userId = req.user.id;
    }

    if (res.statusCode >= 500) {
      logger.error("http_request", meta);
    } else if (res.statusCode >= 400) {
      logger.warn("http_request", meta);
    } else {
      logger.info("http_request", meta);
    }
  });

  next();
}

module.exports = requestLogger;