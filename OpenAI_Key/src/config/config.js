
const config = {
  nodeEnv: process.env.NODE_ENV || "development",

  logging: {
    level:
      process.env.LOG_LEVEL ||
      (process.env.NODE_ENV === "production" ? "info" : "debug")
  },

  port:
    process.env.PORT === undefined
      ? 5000
      : Number(process.env.PORT),

  trustProxyHops:
    process.env.TRUST_PROXY_HOPS === undefined
      ? 0
      : Number(process.env.TRUST_PROXY_HOPS),

  request: {
    jsonLimit: process.env.JSON_BODY_LIMIT || "1mb"
  },

  mongodb: {
    uri: process.env.MONGODB_URI,
    slowQueryMs:
      process.env.MONGODB_SLOW_QUERY_MS === undefined
        ? 250
        : Number(process.env.MONGODB_SLOW_QUERY_MS)
  },

  groq: {
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: "https://api.groq.com/openai/v1",
    chatModel: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    summarizationModel:
      process.env.GROQ_SUMMARIZATION_MODEL || "openai/gpt-oss-120b"
  },

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d"
  },

  frontend: {
    url: (process.env.FRONTEND_URL || "http://localhost:5173")
      .replace(/\/+$/, "")
  },

  email: {
    apiKey: process.env.RESEND_API_KEY,
    fromEmail: process.env.RESEND_FROM_EMAIL,
    verificationExpiresMinutes:
      Number(process.env.EMAIL_VERIFICATION_EXPIRES_MINUTES) || 30,
    passwordResetExpiresMinutes:
      Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES) || 15
  },

  embeddings: {
    // Select the embedding provider through an environment variable.
    // Default to Ollama so existing local development continues to work.
    provider: process.env.EMBEDDING_PROVIDER || "ollama",

    ollama: {
      baseUrl: process.env.OLLAMA_BASE_URL,
      model: process.env.OLLAMA_EMBEDDING_MODEL,
      dimensions: Number(process.env.OLLAMA_EMBEDDING_DIMENSIONS || 768)
    },

    cloudflare: {
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
      apiToken: process.env.CLOUDFLARE_API_TOKEN,
      model:
        process.env.CLOUDFLARE_EMBEDDING_MODEL ||
        "@cf/baai/bge-base-en-v1.5",
      dimensions: Number(
        process.env.CLOUDFLARE_EMBEDDING_DIMENSIONS || 768
      )
    }
  }
};

export const validateConfig = () => {
  const requiredVariables = [
    ["MONGODB_URI", config.mongodb.uri],
    ["GROQ_API_KEY", config.groq.apiKey],
    ["JWT_ACCESS_SECRET", config.jwt.accessSecret],
    ["JWT_REFRESH_SECRET", config.jwt.refreshSecret]
  ];

  const missingVariables = requiredVariables
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (!["ollama", "cloudflare"].includes(config.embeddings.provider)) {
    throw new Error(
      "EMBEDDING_PROVIDER must be either 'ollama' or 'cloudflare'."
    );
  }

  // Validate only the configuration required by the selected provider.
  if (config.embeddings.provider === "ollama") {
    if (!config.embeddings.ollama.baseUrl) {
      missingVariables.push("OLLAMA_BASE_URL");
    }

    if (!config.embeddings.ollama.model) {
      missingVariables.push("OLLAMA_EMBEDDING_MODEL");
    }
  }

  if (config.embeddings.provider === "cloudflare") {
    if (!config.embeddings.cloudflare.accountId) {
      missingVariables.push("CLOUDFLARE_ACCOUNT_ID");
    }

    if (!config.embeddings.cloudflare.apiToken) {
      missingVariables.push("CLOUDFLARE_API_TOKEN");
    }
  }

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVariables.join(", ")}`
    );
  }

  // Validate frontend URL configuration.
  if (config.nodeEnv === "production" && !process.env.FRONTEND_URL) {
    throw new Error("FRONTEND_URL is required in production.");
  }

  let frontendUrl;

  try {
    frontendUrl = new URL(config.frontend.url);
  } catch {
    throw new Error("FRONTEND_URL must be a valid URL.");
  }

  if (
    !["http:", "https:"].includes(frontendUrl.protocol) ||
    frontendUrl.username ||
    frontendUrl.password ||
    frontendUrl.pathname !== "/" ||
    frontendUrl.search ||
    frontendUrl.hash
  ) {
    throw new Error(
      "FRONTEND_URL must contain only a valid HTTP or HTTPS origin."
    );
  }

  if (
    config.nodeEnv === "production" &&
    frontendUrl.protocol !== "https:"
  ) {
    throw new Error("FRONTEND_URL must use HTTPS in production.");
  }

  config.frontend.url = frontendUrl.origin;

  // Validate embedding dimensions for the selected provider.
  const selectedEmbeddingConfig =
    config.embeddings[config.embeddings.provider];

  if (
    !Number.isInteger(selectedEmbeddingConfig.dimensions) ||
    selectedEmbeddingConfig.dimensions <= 0
  ) {
    throw new Error(
      `${config.embeddings.provider.toUpperCase()}_EMBEDDING_DIMENSIONS must be a positive integer.`
    );
  }

  // Validate MongoDB slow-query threshold.
  if (
    !Number.isInteger(config.mongodb.slowQueryMs) ||
    config.mongodb.slowQueryMs < 1 ||
    config.mongodb.slowQueryMs > 60000
  ) {
    throw new Error(
      "MONGODB_SLOW_QUERY_MS must be an integer between 1 and 60000."
    );
  }

  // Validate server port.
  if (
    !Number.isInteger(config.port) ||
    config.port <= 0 ||
    config.port > 65535
  ) {
    throw new Error("PORT must be a valid port number.");
  }

  if (
    !Number.isInteger(config.trustProxyHops) ||
    config.trustProxyHops < 0 ||
    config.trustProxyHops > 10
  ) {
    throw new Error(
      "TRUST_PROXY_HOPS must be an integer between 0 and 10."
    );
  }

  // Validate logging level.
  const validLogLevels = [
    "fatal",
    "error",
    "warn",
    "info",
    "debug",
    "trace",
    "silent"
  ];

  if (!validLogLevels.includes(config.logging.level)) {
    throw new Error(
      `LOG_LEVEL must be one of: ${validLogLevels.join(", ")}`
    );
  }
};

export default config;