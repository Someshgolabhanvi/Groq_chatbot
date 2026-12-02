
import { createHash } from "node:crypto";
import config from "../config/config.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

const OLLAMA_BASE_URL = config.embeddings.baseUrl;
const EMBEDDING_MODEL = config.embeddings.model;
const EMBEDDING_DIMENSIONS = config.embeddings.dimensions;

const REQUEST_TIMEOUT_MS = 120000;
const MAX_CONCURRENT_REQUESTS = 4;
const MAX_QUEUED_REQUESTS = 32;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 256;

// Keep local Ollama work bounded so a burst of chat requests cannot create
// an unbounded number of simultaneous embedding requests.
let activeRequests = 0;
const requestQueue = [];

// Cache only vectors, keyed by a one-way hash of model + input text.
// Raw user text is never retained in the cache key or cache value.
const embeddingCache = new Map();
const inFlightEmbeddings = new Map();

if (!OLLAMA_BASE_URL || !EMBEDDING_MODEL || !EMBEDDING_DIMENSIONS) {
  throw new Error("Missing Ollama environment configuration.");
}

logger.info(
  {
    provider: "ollama",
    model: EMBEDDING_MODEL,
    dimensions: EMBEDDING_DIMENSIONS,
    maxConcurrentRequests: MAX_CONCURRENT_REQUESTS,
    maxQueuedRequests: MAX_QUEUED_REQUESTS
  },
  "Embedding service initialized"
);

const createAbortError = () => {
  const error = new Error("Embedding request was aborted.");
  error.name = "AbortError";
  return error;
};

const createRelease = () => {
  let released = false;

  return () => {
    if (released) return;
    released = true;

    while (requestQueue.length > 0) {
      const next = requestQueue.shift();

      if (next.signal?.aborted) {
        next.cleanup?.();
        next.reject(createAbortError());
        continue;
      }

      next.cleanup?.();
      next.resolve(createRelease());
      return;
    }

    activeRequests = Math.max(0, activeRequests - 1);
  };
};

const acquireRequestSlot = (signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) {
    reject(createAbortError());
    return;
  }

  if (activeRequests < MAX_CONCURRENT_REQUESTS) {
    activeRequests += 1;
    resolve(createRelease());
    return;
  }

  if (requestQueue.length >= MAX_QUEUED_REQUESTS) {
    reject(new Error("Embedding service is busy. Please retry shortly."));
    return;
  }

  const queuedRequest = {
    signal,
    resolve,
    reject,
    cleanup: null
  };

  const onAbort = () => {
    const index = requestQueue.indexOf(queuedRequest);

    if (index !== -1) {
      requestQueue.splice(index, 1);
      queuedRequest.cleanup?.();
      reject(createAbortError());
    }
  };

  queuedRequest.cleanup = () => {
    signal?.removeEventListener("abort", onAbort);
  };

  signal?.addEventListener("abort", onAbort, { once: true });
  requestQueue.push(queuedRequest);
});

/**
 * Execute an operation while holding a bounded request slot.
 */
const withRequestSlot = async (operation, signal) => {
  const release = await acquireRequestSlot(signal);

  try {
    if (signal?.aborted) throw createAbortError();
    return await operation();
  } finally {
    release();
  }
};

/** Generate embeddings for one or multiple text inputs. */
export const generateEmbeddings = async (texts, { signal } = {}) => {
  if (!Array.isArray(texts) || texts.length === 0) {
    throw new Error("At least one text input is required.");
  }

  const normalizedTexts = texts.map((text) => {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("Every embedding input must be a non-empty string.");
    }

    return text.trim();
  });

  return withRequestSlot(async () => {
    const startTime = process.hrtime.bigint();

    const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const requestSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: EMBEDDING_MODEL,
          input: normalizedTexts,
          keep_alive: "10m"
        }),
        signal: requestSignal
      });

      if (!response.ok) {
        // Do not include the provider response body in logs or errors.
        throw new Error(
          `Ollama embedding request failed (${response.status}).`
        );
      }

      const data = await response.json();

      if (
        !Array.isArray(data.embeddings) ||
        data.embeddings.length !== normalizedTexts.length
      ) {
        throw new Error("Invalid embedding response from Ollama.");
      }

      for (const embedding of data.embeddings) {
        if (
          !Array.isArray(embedding) ||
          embedding.length !== EMBEDDING_DIMENSIONS ||
          !embedding.every(Number.isFinite)
        ) {
          throw new Error("Invalid embedding vector dimensions or values.");
        }
      }

      const durationMs =
        Number(process.hrtime.bigint() - startTime) / 1_000_000;

      logger.debug(
        {
          provider: "ollama",
          operation: "generate_embeddings",
          batchSize: normalizedTexts.length,
          dimensions: EMBEDDING_DIMENSIONS,
          durationMs: Number(durationMs.toFixed(2))
        },
        "Ollama embedding request completed"
      );

      return data.embeddings;
    }catch (error) {
  if (signal?.aborted) throw createAbortError();

  const durationMs =
    Number(process.hrtime.bigint() - startTime) / 1_000_000;

  const logMetadata = {
    provider: "ollama",
    operation: "generate_embeddings",
    durationMs: Number(durationMs.toFixed(2))
  };

  if (error.name === "TimeoutError") {
    const timeoutError = new Error(
      "Ollama embedding request timed out."
    );

    logger.error(
      {
        ...logMetadata,
        ...getSafeErrorMetadata(timeoutError)
      },
      "Ollama embedding request timed out"
    );

    throw timeoutError;
  }

  if (error.name === "TypeError") {
    const connectionError = new Error(
      "Unable to connect to Ollama. Check whether Ollama is running."
    );

    logger.error(
      {
        ...logMetadata,
        ...getSafeErrorMetadata(connectionError)
      },
      "Unable to connect to Ollama"
    );

    throw connectionError;
  }

  logger.error(
    {
      ...logMetadata,
      ...getSafeErrorMetadata(error)
    },
    "Ollama embedding request failed"
  );

  throw error;
}
  }, signal);
};

/** Generate and briefly cache one embedding for repeated chat queries. */
export const generateEmbedding = async (text, options = {}) => {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Embedding input must be a non-empty string.");
  }

  const normalizedText = text.trim();
  const cacheKey = createHash("sha256")
    .update(`${EMBEDDING_MODEL}\0${normalizedText}`)
    .digest("hex");

  const cached = embeddingCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    // Refresh insertion order to keep the cache approximately LRU.
    embeddingCache.delete(cacheKey);
    embeddingCache.set(cacheKey, cached);
    return cached.embedding;
  }

  if (cached) embeddingCache.delete(cacheKey);

  // Do not share an abortable request between clients: one disconnected
  // client must not cancel another client's in-flight embedding request.
  if (!options.signal && inFlightEmbeddings.has(cacheKey)) {
    return inFlightEmbeddings.get(cacheKey);
  }

  const request = generateEmbeddings([normalizedText], options)
    .then(([embedding]) => {
      embeddingCache.set(cacheKey, {
        embedding,
        expiresAt: Date.now() + CACHE_TTL_MS
      });

      while (embeddingCache.size > MAX_CACHE_ENTRIES) {
        const oldestKey = embeddingCache.keys().next().value;
        embeddingCache.delete(oldestKey);
      }

      return embedding;
    })
    .finally(() => {
      if (inFlightEmbeddings.get(cacheKey) === request) {
        inFlightEmbeddings.delete(cacheKey);
      }
    });

  if (!options.signal) {
    inFlightEmbeddings.set(cacheKey, request);
  }

  return request;
};
