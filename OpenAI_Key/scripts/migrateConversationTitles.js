
import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDB from "../src/config/database.js";
import Conversation from "../src/models/conversation.model.js";

// Load environment variables from src/.env
dotenv.config({
  path: new URL("../src/.env", import.meta.url)
});

// Validate MongoDB connection string
if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing from src/.env");
}

const generateTitle = (messages = []) => {
  const firstUserMessage = messages.find(
    (message) => message.role === "user"
  );

  if (!firstUserMessage?.content?.trim()) {
    return "Untitled conversation";
  }

  const content = firstUserMessage.content.trim();

  return content.length > 50
    ? `${content.substring(0, 47)}...`
    : content;
};

const migrateConversationTitles = async () => {
  try {
    await connectDB();

    console.log("Starting conversation title migration...");

    const conversations = await Conversation.find({
      $or: [
        { title: { $exists: false } },
        { title: null },
        { title: "" }
      ]
    });

    console.log(
      `Found ${conversations.length} conversations without titles.`
    );

    let updatedCount = 0;

    for (const conversation of conversations) {
      const title = generateTitle(conversation.messages);

      await Conversation.updateOne(
        { _id: conversation._id },
        { $set: { title } }
      );

      console.log(`Updated: ${title}`);
      updatedCount++;
    }

    console.log("--------------------------------");
    console.log("Migration completed successfully!");
    console.log(`Updated conversations: ${updatedCount}`);
    console.log("--------------------------------");

  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
};

migrateConversationTitles();