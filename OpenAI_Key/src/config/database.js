import mongoose from "mongoose";
import config from "./config.js";
import logger, { getSafeErrorMetadata } from "../utils/logger.js";

const connectDB = async () => {
  if (!config.mongodb.uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  try {
    const connection = await mongoose.connect(config.mongodb.uri, {
      maxPoolSize: 20,
      minPoolSize: 2,
      maxIdleTimeMS: 30000,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      waitQueueTimeoutMS: 10000,
      autoIndex: config.nodeEnv !== "production",
      monitorCommands: true
    });

    const client = connection.connection.getClient();

    client.on("commandSucceeded", (event) => {
      if (event.duration < config.mongodb.slowQueryMs) {
        return;
      }

      logger.warn(
        {
          command: event.commandName,
          database: event.databaseName,
          durationMs: event.duration
        },
        "MongoDB slow command detected"
      );
    });

    client.on("commandFailed", (event) => {
      logger.error(
        {
          command: event.commandName,
          database: event.databaseName,
          durationMs: event.duration,
          ...getSafeErrorMetadata(event.failure)
        },
        "MongoDB command failed"
      );
    });

    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB disconnected");
    });

    mongoose.connection.on("reconnected", () => {
      logger.info("MongoDB reconnected");
    });

    mongoose.connection.on("error", (error) => {
      logger.error(
        getSafeErrorMetadata(error),
        "MongoDB connection error"
      );
    });

    logger.info(
      {
        host: connection.connection.host,
        maxPoolSize: 20,
        minPoolSize: 2,
        slowQueryThresholdMs: config.mongodb.slowQueryMs,
        autoIndex: config.nodeEnv !== "production"
      },
      "MongoDB connected and configured"
    );
  } catch (error) {
    logger.fatal(
      getSafeErrorMetadata(error),
      "MongoDB initial connection failed"
    );

    throw error;
  }
};

export default connectDB;