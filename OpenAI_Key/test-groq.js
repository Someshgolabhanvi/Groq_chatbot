
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1"
});

try {
  const completion = await groq.chat.completions.create({
    model: process.env.GROQ_MODEL,
    messages: [
      {
        role: "user",
        content: "Say hello in one sentence."
      }
    ],
    max_tokens: 100
  });

  console.log("Groq response:");
  console.log(completion.choices[0].message.content);

} catch (error) {
  console.error("Groq API test failed:");
  console.error("Name:", error.name);
  console.error("Message:", error.message);
  console.error("Status:", error.status);
  console.error("Code:", error.code);
}
