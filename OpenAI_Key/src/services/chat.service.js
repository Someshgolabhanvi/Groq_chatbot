
import groq from "../config/groq.js";
import { withGroqRetry } from "../utils/groqRetry.utils.js";
import config from "../config/config.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

// Generate a normal, non-streaming AI response
const generateAIResponse = async (messages) => {
  const startTime = process.hrtime.bigint();

  try {
    const completion = await withGroqRetry(() =>
      groq.chat.completions.create({
        model: config.groq.chatModel,
        messages,
        temperature: 0.7,
        max_tokens: 1200,
      })
    );

    const durationMs =
      Number(process.hrtime.bigint() - startTime) / 1_000_000;

    logger.debug(
      {
        provider: "groq",
        operation: "chat_completion",
        durationMs: Number(durationMs.toFixed(2)),
        usage: completion.usage
      },
      "Groq completion succeeded"
    );

    const aiResponse =
      completion.choices[0]?.message?.content ?? "";

    return {
      response: aiResponse,
      usage: completion.usage,
    };
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Groq chat service failed"
    );

    throw error;
  }
};

// Generate a streaming AI response
export const generateAIResponseStream = async (
  messages,
  onChunk,
  signal
) => {
  let fullResponse = "";
  let stream;
  const startTime = process.hrtime.bigint();

  try {
    stream = await withGroqRetry(
      () =>
        groq.chat.completions.create(
          {
            model: config.groq.chatModel,
            messages,
            temperature: 0.7,
            max_tokens: 1200,
            stream: true,
          },
          { signal }
        ),
      { signal }
    );

    for await (const chunk of stream) {
      if (signal?.aborted) {
        break;
      }

      const content =
        chunk.choices[0]?.delta?.content ?? "";

      if (content) {
        fullResponse += content;
        await onChunk(content);
      }
    }

    const durationMs =
      Number(process.hrtime.bigint() - startTime) / 1_000_000;

    logger.debug(
      {
        provider: "groq",
        operation: "chat_completion_stream",
        durationMs: Number(durationMs.toFixed(2)),
        aborted: Boolean(signal?.aborted)
      },
      "Groq streaming completion finished"
    );

    return {
      response: fullResponse,
      aborted: Boolean(signal?.aborted),
    };

  } catch (error) {
    if (signal?.aborted || error.name === "AbortError") {
      return {
        response: fullResponse,
        aborted: true,
      };
    }

    logger.error(
      getSafeErrorMetadata(error),
      "Groq streaming service failed"
    );

    throw error;

  } finally {
    if (signal?.aborted && stream) {
      try {
        await stream.controller?.abort();
      } catch (abortError) {
        logger.warn(
          getSafeErrorMetadata(abortError),
          "Error cancelling Groq stream"
        );
      }
    }
  }
};

// Default export required by chat.controller.js
export default generateAIResponse;
