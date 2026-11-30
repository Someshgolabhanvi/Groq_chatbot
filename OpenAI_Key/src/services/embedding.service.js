
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL;
const EMBEDDING_MODEL = process.env.OLLAMA_EMBEDDING_MODEL;
const EMBEDDING_DIMENSIONS = Number(
  process.env.OLLAMA_EMBEDDING_DIMENSIONS
);

console.log("Ollama URL:", process.env.OLLAMA_BASE_URL);
console.log("Ollama Model:", process.env.OLLAMA_EMBEDDING_MODEL);
console.log(
  "Embedding Dimensions:",
  process.env.OLLAMA_EMBEDDING_DIMENSIONS
);

if (!OLLAMA_BASE_URL || !EMBEDDING_MODEL || !EMBEDDING_DIMENSIONS) {
  throw new Error("Missing Ollama environment configuration.");
}

/**
 * Generate embeddings for one or multiple text inputs.
 */
export const generateEmbeddings = async (texts) => {
  if (!Array.isArray(texts) || texts.length === 0) {
    throw new Error("At least one text input is required.");
  }

  const normalizedTexts = texts.map((text) => {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("Every embedding input must be a non-empty string.");
    }

    return text.trim();
  });

  try {
    const response = await fetch(
      `${OLLAMA_BASE_URL}/api/embed`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: EMBEDDING_MODEL,
          input: normalizedTexts
        }),
        signal: AbortSignal.timeout(30000)
      }
    );

    if (!response.ok) {
      const errorBody = await response.text();

      throw new Error(
        `Ollama embedding request failed (${response.status}): ${errorBody}`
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

    return data.embeddings;
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new Error("Ollama embedding request timed out.");
    }

    if (error.name === "TypeError") {
      throw new Error(
        "Unable to connect to Ollama. Check whether Ollama is running."
      );
    }

    throw error;
  }
};

/**
 * Generate an embedding for a single text.
 */
export const generateEmbedding = async (text) => {
  const embeddings = await generateEmbeddings([text]);

  return embeddings[0];
};
