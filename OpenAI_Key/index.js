import express from "express";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const app = express();

// Middleware to parse JSON request bodies
app.use(express.json());

// Server configuration
const PORT = process.env.PORT || 5000;

// Validate API key
if (!process.env.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY is missing in .env");
}

// Initialize Groq client
const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

// Health check API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Groq AI server is running!"
  });
});

// Chat API
app.post("/api/chat", async (req, res) => {
  try {
    const { message } = req.body;

    // Validate input
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid message."
      });
    }

    console.log("User prompt:", message);

    // Send request to Groq
    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
      messages: [
        {
          role: "system",
          content: "You are a helpful AI assistant."
        },
        {
          role: "user",
          content: message
        }
      ],
      temperature: 0.7,
      max_tokens: 500
    });

    const aiResponse =
      completion.choices[0]?.message?.content ?? "";

    // Return AI response
    return res.status(200).json({
      success: true,
      input: message,
      response: aiResponse,
      usage: completion.usage
    });

  } catch (error) {
    console.error("Groq API error:", error.message);

    return res.status(error.status || 500).json({
      success: false,
      message: "Failed to generate AI response.",
      error: error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
