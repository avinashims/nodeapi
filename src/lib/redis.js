const { createClient } = require("redis");
const logger = require("./logger");

let client = null;
let ready = false;

function getRedisClient() {
  return client;
}

function isRedisReady() {
  return ready && client?.isOpen;
}

async function connectRedis() {
  const url = process.env.REDIS_URL;
  if (!url) {
    logger.warn("REDIS_URL not set — API will run without Redis cache");
    return false;
  }

  client = createClient({ url });

  client.on("error", (err) => {
    ready = false;
    logger.error("redis_client_error", { message: err.message });
  });

  client.on("ready", () => {
    ready = true;
  });

  try {
    await client.connect();
    ready = true;
    logger.info("redis_client_connected");
    return true;
  } catch (err) {
    ready = false;
    logger.error("redis_connection_failed", { message: err.message });
    return false;
  }
}

async function disconnectRedis() {
  if (client?.isOpen) {
    await client.quit();
  }
  ready = false;
}

module.exports = {
  connectRedis,
  disconnectRedis,
  getRedisClient,
  isRedisReady,
};
