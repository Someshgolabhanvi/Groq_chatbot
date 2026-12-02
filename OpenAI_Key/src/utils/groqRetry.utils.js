
import logger, {
  getSafeErrorMetadata
} from "./logger.js";

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 10000;

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Groq request was aborted."));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, ms);

    const handleAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", handleAbort);
      reject(new Error("Groq request was aborted."));
    };

    signal?.addEventListener("abort", handleAbort, {
      once: true
    });
  });

const getStatusCode = (error) =>
  error.status || error.response?.status;

const getRetryAfter = (error) => {
  const retryAfter = error.headers?.get?.("retry-after");

  if (!retryAfter) return null;

  const seconds = Number(retryAfter);

  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }

  const date = Date.parse(retryAfter);

  if (!Number.isNaN(date)) {
    return Math.max(0, date - Date.now());
  }

  return null;
};

const isDailyQuotaError = (error) => {
  const message =
    error.error?.message || error.message || "";

  return (
    getStatusCode(error) === 429 &&
    error.error?.type === "tokens" &&
    /tokens per day|daily token/i.test(message)
  );
};

const isRetryableError = (error) => {
  const status = getStatusCode(error);

  if (isDailyQuotaError(error)) {
    return false;
  }

  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    error.code === "ECONNRESET" ||
    error.code === "ETIMEDOUT" ||
    error.code === "ECONNREFUSED"
  );
};

export const withGroqRetry = async (
  operation,
  { maxRetries = MAX_RETRIES, signal } = {}
) => {
  let attempt = 0;

  while (true) {
    if (signal?.aborted) {
      throw new Error("Groq request was aborted.");
    }

    try {
      return await operation();
    } catch (error) {
      if (
        signal?.aborted ||
        error.name === "AbortError"
      ) {
        throw error;
      }

      if (isDailyQuotaError(error)) {
        logger.warn(
          {
            provider: "groq",
            statusCode: getStatusCode(error),
            retryAttempt: attempt
          },
          "Groq daily token quota exhausted; skipping retries"
        );

        throw error;
      }

      if (!isRetryableError(error) || attempt >= maxRetries) {
        logger.error(
          {
            provider: "groq",
            retryAttempt: attempt,
            maxRetries,
            statusCode: getStatusCode(error),
            ...getSafeErrorMetadata(error)
          },
          "Groq request failed; retries exhausted or error is not retryable"
        );

        throw error;
      }

      const retryAfter = getRetryAfter(error);

      const exponentialDelay = Math.min(
        BASE_DELAY_MS * 2 ** attempt,
        MAX_DELAY_MS
      );

      // Never retry earlier than the provider's Retry-After.
      const delay = retryAfter ?? exponentialDelay;

      attempt += 1;

      logger.warn(
        {
          provider: "groq",
          retryAttempt: attempt,
          maxRetries,
          delayMs: delay,
          statusCode: getStatusCode(error),
          ...getSafeErrorMetadata(error)
        },
        "Groq request failed; retry scheduled"
      );

      await sleep(delay, signal);
    }
  }
};
