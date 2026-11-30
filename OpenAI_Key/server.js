
import dotenv from "dotenv";

dotenv.config({
  path: new URL("./src/.env", import.meta.url)
});

// Load modules after environment variables are available
const { default: connectDB } = await import(
  "./src/config/database.js"
);

const { default: app } = await import(
  "./src/app.js"
);

const PORT = process.env.PORT || 5000;

// Connect to MongoDB first
await connectDB();

// Start Express server only after successful connection
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
