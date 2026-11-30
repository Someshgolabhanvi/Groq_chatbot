
import express from "express";
import cors from "cors";

import chatRoutes from "./routes/chat.routes.js";
import memoryRoutes from "./routes/memory.routes.js";
import authRoutes from "./routes/auth.routes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173"
  })
);

app.use(express.json());

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Groq AI server is running!"
  });
});

app.use("/api/chat", chatRoutes);
app.use("/api/memories", memoryRoutes);
app.use("/api/auth", authRoutes);

export default app;