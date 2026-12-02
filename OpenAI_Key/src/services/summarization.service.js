
import groq from "../config/groq.js";
import config from "../config/config.js";
import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

const summarizeConversation = async (messages, previousSummary = "") => {
  try {
    // Only user messages are treated as the source of truth.
    const conversationText = messages
      .filter((message) => message.role === "user")
      .map((message) => `USER: ${message.content}`)
      .join("\n\n");

    // Nothing new to summarize.
    if (!conversationText.trim()) {
      return previousSummary;
    }

    const completion = await groq.chat.completions.create({
      model: config.groq.summarizationModel,

      messages: [
        {
          role: "system",
          content: `
You are a precise conversation summarization assistant.

Your task is to update the previous summary using the new user messages.

STRICT RULES:
1. Use ONLY information explicitly stated in the previous summary or new user messages.
2. Never invent, assume, recommend, or add technically plausible details.
3. Never create filenames, folder structures, APIs, database fields, or implementation details unless explicitly mentioned.
4. Clearly distinguish completed work, ongoing work, decisions, and planned work.
5. Preserve important user preferences, decisions, project details, and unresolved tasks.
6. If new messages correct earlier information, use the latest explicit correction.
7. Do not repeat information unnecessarily.
8. Include only details useful for continuing the conversation.
9. Never treat suggestions, examples, or hypothetical implementations as completed work.
10. Only mark something as completed when the user explicitly confirms it was implemented or completed.
11. Do not infer implementation status from a user's technical question.

OUTPUT:
- Keep the complete summary under 150 words.
- Use concise bullet points.
- Do not leave unfinished sentences or bullets.
- Return only the updated summary.
- Do not include explanations.
          `,
        },
        {
          role: "user",
          content: `
Previous summary:
${previousSummary || "No previous summary."}

New user messages:
${conversationText}

Create an updated summary combining both.
          `,
        },
      ],

      temperature: 0.3,
      max_completion_tokens: 1200,
    });

    const choice = completion.choices[0];

    logger.debug(
        {
          provider: "groq",
          operation: "conversation_summarization",
          finishReason: choice?.finish_reason
        },
        "Summarization completion received"
      );
    logger.debug(
        {
          provider: "groq",
          operation: "conversation_summarization",
          usage: completion.usage
        },
        "Summarization token usage"
      );

    if (choice?.finish_reason === "length") {
      throw new Error("Summarization response was truncated.");
    }

    const summary = choice?.message?.content?.trim();

    if (!summary) {
      throw new Error("Summarization returned an empty response.");
    }


    return summary;
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Conversation summarization failed"
    );
    throw error;
  }
};

export default summarizeConversation;