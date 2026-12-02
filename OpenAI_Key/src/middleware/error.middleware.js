import config from "../config/config.js";
import logger, { getSafeErrorMetadata } from "../utils/logger.js";

const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Request failed";

  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body";
  } else if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body too large";
  }

  if (
    !Number.isInteger(statusCode) ||
    statusCode < 400 ||
    statusCode > 599
  ) {
    statusCode = 500;
  }

  const route = req.route?.path
    ? `${req.baseUrl || ""}${req.route.path}`
    : "unmatched";

  const logData = {
    requestId: req.id,
    method: req.method,
    route,
    statusCode,
    ...getSafeErrorMetadata(err),
    ...(config.nodeEnv !== "production"
      ? { stack: err.stack }
      : {})
  };

  if (statusCode >= 500) {
    logger.error(logData, "API internal error");
  } else {
    logger.warn(logData, "API request error");
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Internal server error"
        : message
  });
};

export default errorMiddleware;