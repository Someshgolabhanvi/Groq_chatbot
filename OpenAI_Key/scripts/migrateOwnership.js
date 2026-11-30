import dotenv from "dotenv";
import mongoose from "mongoose";

import User from "../src/models/user.model.js";
import Conversation from "../src/models/conversation.model.js";
import Memory from "../src/models/memory.model.js";

dotenv.config({ path: "./src/.env" });

const migrateOwnership = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is not configured");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected for migration.");

    // We expect exactly one registered user.
    const users = await User.find()
      .select("_id")
      .limit(2)
      .lean();

    if (users.length !== 1) {
      throw new Error(
        `Expected exactly one user, but found ${users.length}. Migration stopped.`
      );
    }

    const userId = users[0]._id;

    console.log("User found:", userId.toString());

    // Remove the old globally unique memoryKey index.
    const memoryIndexes = await Memory.collection.indexes();

    const oldMemoryKeyIndex = memoryIndexes.find(
      (index) => index.name === "memoryKey_1"
    );

    if (oldMemoryKeyIndex) {
      await Memory.collection.dropIndex("memoryKey_1");

      console.log("Old memoryKey index removed.");
    }

    // Assign existing conversations to the only registered user.
    const conversationResult = await Conversation.updateMany(
      {
        $or: [
          { userId: { $exists: false } },
          { userId: null }
        ]
      },
      {
        $set: { userId }
      }
    );

    // Assign existing memories to the only registered user.
    const memoryResult = await Memory.updateMany(
      {
        $or: [
          { userId: { $exists: false } },
          { userId: null }
        ]
      },
      {
        $set: { userId }
      }
    );

    // Create indexes declared by the updated schemas.
    await Conversation.createIndexes();
    await Memory.createIndexes();

    console.log("--------------------------------");
    console.log("Ownership migration completed.");
    console.log(
      "Conversations updated:",
      conversationResult.modifiedCount
    );
    console.log(
      "Memories updated:",
      memoryResult.modifiedCount
    );
    console.log("User ID:", userId.toString());
    console.log("--------------------------------");

  } catch (error) {
    console.error("Ownership migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

migrateOwnership();