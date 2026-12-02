
import OpenAI from "openai";
import config from "./config.js";

if (!config.groq.apiKey) {
  throw new Error("GROQ_API_KEY is missing in .env");
}

const groq = new OpenAI({
  apiKey: config.groq.apiKey,
  baseURL: config.groq.baseUrl
});

export default groq;