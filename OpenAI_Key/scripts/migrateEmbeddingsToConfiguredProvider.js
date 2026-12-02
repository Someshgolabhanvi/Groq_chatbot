
import mongoose from "mongoose";

import connectDB from "../src/config/database.js";
import config from "../src/config/config.js";
import Memory from "../src/models/memory.model.js";
import {
  generateEmbeddings
} from "../src/services/embedding.service.js";

const BATCH_SIZE = 5;

// Dry-run is the default. Pass --apply to update MongoDB.
const APPLY_CHANGES = process.argv.includes("--apply");

const provider = config.embeddings.provider;
const providerConfig = config.embeddings[provider];

const model = providerConfig.model;
const dimensions = providerConfig.dimensions;

// Find memories that need embeddings from the configured provider/model.
const migrationFilter = {
  embedding: {
    $exists: true,
    $type: "array",
    $ne: []
  },
  $or: [
    { embeddingProvider: { $ne: provider } },
    { embeddingModel: { $ne: model } }
  ]
};

const validateEmbeddings = (embeddings, expectedCount) => {
  if (
    !Array.isArray(embeddings) ||
    embeddings.length !== expectedCount
  ) {
    throw new Error("Embedding count does not match batch size.");
  }

  for (const embedding of embeddings) {
    if (
      !Array.isArray(embedding) ||
      embedding.length !== dimensions ||
      !embedding.every(Number.isFinite)
    ) {
      throw new Error(
        `Invalid embedding. Expected ${dimensions} finite numbers.`
      );
    }
  }
};

const runMigration = async () => {
  console.log("\n======================================");
  console.log(" EMBEDDING PROVIDER MIGRATION");
  console.log("======================================");

  console.log("Provider:", provider);
  console.log("Model:", model);
  console.log("Dimensions:", dimensions);
  console.log("Batch size:", BATCH_SIZE);
  console.log("Mode:", APPLY_CHANGES ? "APPLY" : "DRY RUN");

  if (!["ollama", "cloudflare"].includes(provider)) {
    throw new Error("Unsupported embedding provider.");
  }

  if (dimensions !== 768) {
    throw new Error("Unexpected embedding dimensions.");
  }

await connectDB();

// Ensure the Memory model's indexes are initialized before migration.
await Memory.init();

const total = await Memory.countDocuments(migrationFilter);

  console.log("\nMemories requiring migration:", total);

  if (total === 0) {
    console.log("All memories already use the configured provider/model.");
    return;
  }

  if (!APPLY_CHANGES) {
    console.log("\nDRY RUN completed.");
    console.log("No database records were modified.");
    console.log("Run with --apply to perform the migration.");
    return;
  }

  let processed = 0;
  let modified = 0;
  let failed = 0;
  let lastId = null;

  while (true) {
    const batchFilter = {
      ...migrationFilter,
      ...(lastId ? { _id: { $gt: lastId } } : {})
    };

    const memories = await Memory.find(batchFilter)
      .select("_id content")
      .sort({ _id: 1 })
      .limit(BATCH_SIZE)
      .lean();

    if (memories.length === 0) {
      break;
    }

    lastId = memories[memories.length - 1]._id;

    try {
      const contents = memories.map((memory) => memory.content);

      const embeddings = await generateEmbeddings(contents);

      validateEmbeddings(embeddings, memories.length);

      const operations = memories.map((memory, index) => ({
        updateOne: {
          filter: {
            _id: memory._id,
            content: memory.content
          },
          update: {
            $set: {
              embedding: embeddings[index],
              embeddingModel: model,
              embeddingProvider: provider
            }
          }
        }
      }));

      const result = await Memory.bulkWrite(operations, {
        ordered: true
      });

      processed += memories.length;
      modified += result.modifiedCount;

      console.log(
        `Processed: ${processed}/${total} | Updated: ${modified}`
      );
    } catch (error) {
      failed += memories.length;

      console.error(
        `Batch failed. Last memory ID: ${String(lastId)}`
      );

      console.error(error.message);

      // Stop rather than silently skipping failed batches.
      throw error;
    }
  }

  console.log("\n======================================");
  console.log(" MIGRATION SUMMARY");
  console.log("======================================");
  console.log("Initially requiring migration:", total);
  console.log("Processed:", processed);
  console.log("Updated:", modified);
  console.log("Failed batches:", failed);

  console.log(
    "\nRun the script again to check whether anything remains."
  );
};

try {
  await runMigration();
} catch (error) {
  console.error("\nMigration failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
