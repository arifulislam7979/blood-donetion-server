import { env } from "node:process";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";


const startServer = async () => {
  await connectDatabase();

  app.listen(env.port, () => {
    console.log(`Server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
};

startServer().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
