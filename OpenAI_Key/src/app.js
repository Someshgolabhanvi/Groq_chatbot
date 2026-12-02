import helmet from "helmet";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import config from "./config/config.js";
import chatRoutes from "./routes/chat.routes.js";
import memoryRoutes from "./routes/memory.routes.js";
import authRoutes from "./routes/auth.routes.js";
import errorMiddleware from "./middleware/error.middleware.js";
import requestContextMiddleware from "./middleware/requestContext.middleware.js";

const app = express();

if (config.trustProxyHops > 0) {
  app.set("trust proxy", config.trustProxyHops);
}

// Assign a request ID before processing requests.
app.use(requestContextMiddleware);

// Security headers.
app.use(
  helmet({
    hsts: config.nodeEnv === "production" ? undefined : false
  })
);

// CORS configuration.
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === config.frontend.url) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true
  })
);

// Liveness check.
app.get("/health/live", (req, res) => {
  res.status(200).json({
    success: true,
    status: "alive"
  });
});

// Readiness check.
app.get("/health/ready", (req, res) => {
  const isDatabaseConnected = mongoose.connection.readyState === 1;

  if (!isDatabaseConnected) {
    return res.status(503).json({
      success: false,
      status: "not_ready",
      database: "disconnected"
    });
  }

  res.status(200).json({
    success: true,
    status: "ready",
    database: "connected"
  });
});

// Request body parsing.
app.use(
  express.json({
    limit: config.request.jsonLimit
  })
);

// Root health check.
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Groq AI server is running!"
  });
});

// API routes.
app.use("/api/chat", chatRoutes);
app.use("/api/memories", memoryRoutes);
app.use("/api/auth", authRoutes);

// Unknown routes.
app.use((req, res, next) => {
  const error = new Error("Route not found");
  error.statusCode = 404;
  next(error);
});

// Centralized error handler must remain last.
app.use(errorMiddleware);

export default app;