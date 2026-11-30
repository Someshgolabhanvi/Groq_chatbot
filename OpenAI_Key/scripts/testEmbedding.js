import "dotenv/config";
import {
  generateEmbedding,
  generateEmbeddings
} from "../src/services/embedding.service.js";

const testEmbedding = async () => {
  try {
    console.log("Testing single embedding...");

    const embedding = await generateEmbedding(
      "I am a MERN stack developer."
    );

    console.log("Single embedding generated!");
    console.log("Dimensions:", embedding.length);
    console.log("First 5 values:", embedding.slice(0, 5));

    console.log("\nTesting multiple embeddings...");

    const embeddings = await generateEmbeddings([
      "I am a MERN stack developer.",
      "I enjoy playing cricket."
    ]);

    console.log("Number of embeddings:", embeddings.length);

    embeddings.forEach((vector, index) => {
      console.log(`Embedding ${index + 1}: ${vector.length} dimensions`);
    });

  } catch (error) {
    console.error("Embedding test failed:", error.message);
  }
};

testEmbedding();