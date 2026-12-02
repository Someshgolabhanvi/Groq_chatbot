
import { createHash } from "node:crypto";
import config from "../config/config.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

const PROVIDER = config.embeddings.provider;
const PROVIDER_CONFIG = config.embeddings[PROVIDER];

const EMBEDDING_MODEL = PROVIDER_CONFIG.model;
const EMBEDDING_DIMENSIONS = PROVIDER_CONFIG.dimensions;

const REQUEST_TIMEOUT_MS = 120000;
const MAX_CONCURRENT_REQUESTS = 4;
const MAX_QUEUED_REQUESTS = 32;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 256;

const OLLAMA_BASE_URL = PROVIDER_CONFIG.baseUrl;
const CLOUDFLARE_ACCOUNT_ID = PROVIDER_CONFIG.accountId;
const CLOUDFLARE_API_TOKEN = PROVIDER_CONFIG.apiToken;

let activeRequests = 0;
const requestQueue = [];

const embeddingCache = new Map();
const inFlightEmbeddings = new Map();

if (!EMBEDDING_MODEL || !EMBEDDING_DIMENSIONS) {
  throw new Error("Missing embedding model configuration.");
}

if (PROVIDER === "ollama" && !OLLAMA_BASE_URL) {
  throw new Error("Missing Ollama base URL configuration.");
}

if (
  PROVIDER === "cloudflare" &&
  (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN)
) {
  throw new Error("Missing Cloudflare Workers AI configuration.");
}

logger.info(
  {
    provider: PROVIDER,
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

const acquireRequestSlot = (signal) =>
  new Promise((resolve, reject) => {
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
      reject(
        new Error("Embedding service is busy. Please retry shortly.")
      );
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

const withRequestSlot = async (operation, signal) => {
  const release = await acquireRequestSlot(signal);

  try {
    if (signal?.aborted) throw createAbortError();
    return await operation();
  } finally {
    release();
  }
};

/**
 * Validate embedding vectors from either provider.
 */
const validateEmbeddings = (embeddings, expectedCount) => {
  if (
    !Array.isArray(embeddings) ||
    embeddings.length !== expectedCount
  ) {
    throw new Error(
      `Invalid embedding response from ${PROVIDER}.`
    );
  }

  for (const embedding of embeddings) {
    if (
      !Array.isArray(embedding) ||
      embedding.length !== EMBEDDING_DIMENSIONS ||
      !embedding.every(Number.isFinite)
    ) {
      throw new Error(
        `Invalid embedding vector dimensions or values from ${PROVIDER}.`
      );
    }
  }

  return embeddings;
};

/**
 * Generate embeddings using local Ollama.
 */
const generateOllamaEmbeddings = async (texts, signal) => {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: texts,
      keep_alive: "10m"
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(
      `Ollama embedding request failed (${response.status}).`
    );
  }

  const data = await response.json();

  return validateEmbeddings(
    data.embeddings,
    texts.length
  );
};

/**
 * Generate embeddings using Cloudflare Workers AI.
 */
const generateCloudflareEmbeddings = async (texts, signal) => {
  const endpoint =
    `https://api.cloudflare.com/client/v4/accounts/` +
    `${CLOUDFLARE_ACCOUNT_ID}/ai/run/${EMBEDDING_MODEL}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      text: texts
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(
      `Cloudflare embedding request failed (${response.status}).`
    );
  }

  const data = await response.json();

  if (data.success !== true || !data.result) {
    throw new Error("Invalid response from Cloudflare Workers AI.");
  }

  return validateEmbeddings(
    data.result.data,
    texts.length
  );
};

/**
 * Generate embeddings for one or multiple text inputs.
 */
export const generateEmbeddings = async (
  texts,
  { signal } = {}
) => {
  if (!Array.isArray(texts) || texts.length === 0) {
    throw new Error("At least one text input is required.");
  }

  const normalizedTexts = texts.map((text) => {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error(
        "Every embedding input must be a non-empty string."
      );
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
      const embeddings =
        PROVIDER === "ollama"
          ? await generateOllamaEmbeddings(
              normalizedTexts,
              requestSignal
            )
          : await generateCloudflareEmbeddings(
              normalizedTexts,
              requestSignal
            );

      const durationMs =
        Number(process.hrtime.bigint() - startTime) / 1_000_000;

      logger.debug(
        {
          provider: PROVIDER,
          operation: "generate_embeddings",
          batchSize: normalizedTexts.length,
          dimensions: EMBEDDING_DIMENSIONS,
          durationMs: Number(durationMs.toFixed(2))
        },
        "Embedding request completed"
      );

      return embeddings;
    } catch (error) {
      if (signal?.aborted) {
        throw createAbortError();
      }

      const durationMs =
        Number(process.hrtime.bigint() - startTime) / 1_000_000;

      const logMetadata = {
        provider: PROVIDER,
        operation: "generate_embeddings",
        durationMs: Number(durationMs.toFixed(2))
      };

      if (
        error.name === "TimeoutError" ||
        error.name === "AbortError"
      ) {
        const timeoutError = new Error(
          `${PROVIDER} embedding request timed out.`
        );

        logger.error(
          {
            ...logMetadata,
            ...getSafeErrorMetadata(timeoutError)
          },
          "Embedding request timed out"
        );

        throw timeoutError;
      }

      if (error.name === "TypeError") {
        const connectionError = new Error(
          PROVIDER === "ollama"
            ? "Unable to connect to Ollama. Check whether Ollama is running."
            : "Unable to connect to Cloudflare Workers AI."
        );

        logger.error(
          {
            ...logMetadata,
            ...getSafeErrorMetadata(connectionError)
          },
          "Embedding provider connection failed"
        );

        throw connectionError;
      }

      logger.error(
        {
          ...logMetadata,
          ...getSafeErrorMetadata(error)
        },
        "Embedding request failed"
      );

      throw error;
    }
  }, signal);
};

/**
 * Generate and briefly cache one embedding.
 */
export const generateEmbedding = async (text, options = {}) => {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error(
      "Embedding input must be a non-empty string."
    );
  }

  const normalizedText = text.trim();

  // Include provider and model to prevent cross-provider cache reuse.
  const cacheKey = createHash("sha256")
    .update(
      `${PROVIDER}\0${EMBEDDING_MODEL}\0${normalizedText}`
    )
    .digest("hex");

  const cached = embeddingCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    embeddingCache.delete(cacheKey);
    embeddingCache.set(cacheKey, cached);
    return cached.embedding;
  }

  if (cached) {
    embeddingCache.delete(cacheKey);
  }

  // An abortable request must not be shared across clients.
  if (
    !options.signal &&
    inFlightEmbeddings.has(cacheKey)
  ) {
    return inFlightEmbeddings.get(cacheKey);
  }

  const request = generateEmbeddings(
    [normalizedText],
    options
  )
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
