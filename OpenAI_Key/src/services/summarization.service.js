
import groq from "../config/groq.js";

const summarizeConversation = async (messages, previousSummary = "") => {
  try {
    const conversationText = messages
      .map((message) => {
        return `${message.role.toUpperCase()}: ${message.content}`;
      })
      .join("\n\n");

    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",

      messages: [
        {
          role: "system",
          content: `
You are a conversation summarization assistant.

Create a concise summary of the conversation.
Preserve:
- Important facts and decisions
- User preferences and learning goals
- Technical details and project progress
- Unresolved questions and next steps

Do not invent information.
Avoid repeating information already present in the previous summary.
Return only the updated summary.
          `
        },
        {
          role: "user",
          content: `
Previous summary:
${previousSummary || "No previous summary."}

New conversation messages:
${conversationText}

Create an updated summary combining both.
          `
        }
      ],

      temperature: 0.3,
      max_tokens: 500
    });

    return completion.choices[0]?.message?.content?.trim() || previousSummary;

  } catch (error) {
    console.error("Conversation summarization error:", error.message);
    throw error;
  }
};

export default summarizeConversation;