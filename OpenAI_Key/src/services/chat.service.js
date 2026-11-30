
import groq from "../config/groq.js";

const generateAIResponse = async (messages) => {
  try {
    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
      messages,
      temperature: 0.7,
      max_tokens: 1200
    });

    const aiResponse =
      completion.choices[0]?.message?.content ?? "";

    return {
      response: aiResponse,
      usage: completion.usage
    };
  } catch (error) {
    console.error("Chat service error:", error.message);
    throw error;
  }
};

// Streaming AI response
export const generateAIResponseStream = async (
  messages,
  onChunk,
  signal
) => {
  let fullResponse = "";

  try {
    const stream = await groq.chat.completions.create(
      {
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        messages,
        temperature: 0.7,
        max_tokens: 1200,
        stream: true
      },
      {
        signal
      }
    );

    for await (const chunk of stream) {
      if (signal?.aborted) {
        break;
      }

      const content =
        chunk.choices[0]?.delta?.content ?? "";

      if (content) {
        fullResponse += content;
        onChunk(content);
      }
    }

    return {
      response: fullResponse,
      aborted: Boolean(signal?.aborted)
    };

  } catch (error) {
    if (signal?.aborted || error.name === "AbortError") {
      return {
        response: fullResponse,
        aborted: true
      };
    }

    console.error("Groq streaming error:", error.message);
    throw error;
  }
};

export default generateAIResponse;
