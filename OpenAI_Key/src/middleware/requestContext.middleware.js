import { randomUUID } from "node:crypto";
import logger from "../utils/logger.js";

const requestContextMiddleware = (req, res, next) => {
  const requestId = randomUUID();
  const startTime = process.hrtime.bigint();

  req.id = requestId;
  res.setHeader("X-Request-ID", requestId);

  res.on("finish", () => {
    const durationMs =
      Number(process.hrtime.bigint() - startTime) / 1_000_000;

    const route = req.route?.path
      ? `${req.baseUrl || ""}${req.route.path}`
      : "unmatched";

    const logData = {
      requestId,
      method: req.method,
      route,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2))
    };

    if (res.statusCode >= 500) {
      logger.error(logData, "HTTP request failed");
    } else if (res.statusCode >= 400) {
      logger.warn(logData, "HTTP request returned client error");
    } else {
      logger.info(logData, "HTTP request completed");
    }
  });

  next();
};

export default requestContextMiddleware;