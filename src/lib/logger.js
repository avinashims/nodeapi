const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };

function currentLevel() {
  const raw = (process.env.LOG_LEVEL || "").toLowerCase();
  if (raw && LEVELS[raw] !== undefined) return raw;
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

function useJsonFormat() {
  if (process.env.LOG_FORMAT === "json") return true;
  if (process.env.LOG_FORMAT === "pretty") return false;
  return process.env.NODE_ENV === "production";
}

function shouldLog(level) {
  return LEVELS[level] <= LEVELS[currentLevel()];
}

function write(level, message, meta) {
  if (!shouldLog(level)) return;

  const entry = {
    time: new Date().toISOString(),
    level,
    msg: message,
    ...(meta && Object.keys(meta).length ? meta : {}),
  };

  if (useJsonFormat()) {
    const line = JSON.stringify(entry);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
    return;
  }

  const metaStr =
    meta && Object.keys(meta).length
      ? ` ${JSON.stringify(meta)}`
      : "";
  const line = `[${entry.time}] ${level.toUpperCase()} ${message}${metaStr}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

const logger = {
  error(message, meta) {
    write("error", message, meta);
  },
  warn(message, meta) {
    write("warn", message, meta);
  },
  info(message, meta) {
    write("info", message, meta);
  },
  debug(message, meta) {
    write("debug", message, meta);
  },
};

module.exports = logger;