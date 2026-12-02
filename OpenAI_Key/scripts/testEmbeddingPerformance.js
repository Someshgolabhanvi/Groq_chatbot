import assert from "node:assert/strict";

const dimensions = Number(process.env.OLLAMA_EMBEDDING_DIMENSIONS);

if (!Number.isInteger(dimensions) || dimensions <= 0) {
  throw new Error("OLLAMA_EMBEDDING_DIMENSIONS must be configured in src/.env.");
}

let requestCount = 0;
let activeRequests = 0;
let maximumActiveRequests = 0;

globalThis.fetch = async (_url, options) => {
  requestCount += 1;
  activeRequests += 1;
  maximumActiveRequests = Math.max(maximumActiveRequests, activeRequests);

  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 20);
      const onAbort = () => {
        clearTimeout(timer);
        reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
      };

      if (options.signal?.aborted) {
        onAbort();
        return;
      }

      options.signal?.addEventListener("abort", onAbort, { once: true });
    });

    const body = JSON.parse(options.body);

    return {
      ok: true,
      json: async () => ({
        embeddings: body.input.map(() => Array(dimensions).fill(0.01))
      })
    };
  } finally {
    activeRequests -= 1;
  }
};

const { generateEmbedding, generateEmbeddings } = await import(
  "../src/services/embedding.service.js"
);

// Concurrent identical queries should share one in-flight request.
const repeated = await Promise.all(
  Array.from({ length: 8 }, () => generateEmbedding("same performance test query"))
);

assert.equal(requestCount, 1, "Identical concurrent queries should be deduplicated.");
assert.ok(repeated.every((vector) => vector.length === dimensions));

// A subsequent identical query should be served from the short-lived cache.
await generateEmbedding("same performance test query");
assert.equal(requestCount, 1, "Cached queries should not call Ollama again.");

// Unique concurrent requests should respect the configured concurrency cap.
await Promise.all(
  Array.from({ length: 12 }, (_, index) => generateEmbedding(`unique query ${index}`))
);

assert.ok(
  maximumActiveRequests <= 4,
  `Expected at most 4 concurrent Ollama requests; observed ${maximumActiveRequests}.`
);

const batch = await generateEmbeddings(["first batch input", "second batch input"]);
assert.equal(batch.length, 2);
assert.ok(batch.every((vector) => vector.length === dimensions));

console.log("Embedding performance checks passed.");
console.log(`Mock Ollama requests: ${requestCount}`);
console.log(`Maximum concurrent requests: ${maximumActiveRequests}`);
console.log(`Embedding dimensions: ${dimensions}`);
