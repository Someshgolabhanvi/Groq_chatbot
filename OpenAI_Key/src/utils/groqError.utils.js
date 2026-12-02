
export const getGroqUserError = (error) => {
  const status = error.status || error.response?.status;

  const errorMessage =
    error.error?.message || error.message || "";

  // Daily token quota exhausted.
  if (
    status === 429 &&
    error.error?.type === "tokens" &&
    /tokens per day|daily token/i.test(errorMessage)
  ) {
    return {
      statusCode: 429,
      message:
        "The AI service has reached its daily usage limit. Please try again later."
    };
  }

  // Temporary rate limit.
  if (status === 429) {
    return {
      statusCode: 429,
      message:
        "The AI service is receiving too many requests. Please wait a moment and try again."
    };
  }

  // Provider/server errors.
  if ([500, 502, 503, 504].includes(status)) {
    return {
      statusCode: 503,
      message:
        "The AI service is temporarily unavailable. Please try again shortly."
    };
  }

  // Network errors.
  if (
    ["ECONNRESET", "ETIMEDOUT", "ECONNREFUSED"].includes(
      error.code
    )
  ) {
    return {
      statusCode: 503,
      message:
        "Unable to connect to the AI service. Please check your connection and try again."
    };
  }

  // Fallback.
  return {
    statusCode: 500,
    message:
      "Something went wrong while generating your response. Please try again."
  };
};
