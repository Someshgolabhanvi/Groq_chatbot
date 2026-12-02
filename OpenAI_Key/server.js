import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config({
  path: new URL("./src/.env", import.meta.url)
});

const { default: config, validateConfig } = await import(
  "./src/config/config.js"
);

const { default: logger, getSafeErrorMetadata } = await import(
  "./src/utils/logger.js"
);

const { default: connectDB } = await import(
  "./src/config/database.js"
);

const { default: app } = await import(
  "./src/app.js"
);

validateConfig();

await connectDB();

const server = app.listen(config.port, () => {
  logger.info(
    { port: config.port },
    "HTTP server started"
  );
});

let isShuttingDown = false;

const shutdown = (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info({ signal }, "Graceful shutdown started");

  const shutdownTimeout = setTimeout(() => {
    logger.error("Shutdown timeout reached; closing remaining connections");
    server.closeAllConnections();
  }, 10000);

  shutdownTimeout.unref();

  server.close(async (error) => {
    clearTimeout(shutdownTimeout);

    if (error) {
      logger.error(
        getSafeErrorMetadata(error),
        "HTTP server shutdown failed"
      );

      process.exitCode = 1;
    } else {
      logger.info("HTTP server closed");
    }

    try {
      await mongoose.disconnect();
      logger.info("MongoDB disconnected successfully");
    } catch (dbError) {
      logger.error(
        getSafeErrorMetadata(dbError),
        "MongoDB shutdown failed"
      );

      process.exitCode = 1;
    }

    logger.info("Graceful shutdown completed");
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("uncaughtException", (error) => {
  logger.fatal(
    getSafeErrorMetadata(error),
    "Uncaught exception"
  );

  process.exitCode = 1;
  shutdown("uncaughtException");
});

process.on("unhandledRejection", (error) => {
  logger.fatal(
    getSafeErrorMetadata(error),
    "Unhandled promise rejection"
  );

  process.exitCode = 1;
  shutdown("unhandledRejection");
});