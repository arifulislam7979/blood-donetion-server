import mongoose from "mongoose";
import { env } from "./env.js";

let connectionPromise: Promise<typeof mongoose> | null = null;

/**
 * Connects Mongoose lazily and reuses the in-flight connection.
 *
 * Vercel runs the Express app as a single function and may load `src/app.ts`
 * directly without executing `src/index.ts`, so connecting must not rely on
 * the server entry file. Middleware in `app.ts` calls this before each API
 * route, which also lets a dropped connection reconnect on the next request.
 */
export const connectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) return;

  if (mongoose.connection.readyState === 0) {
    connectionPromise = null;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(env.mongoUri, {
        dbName: "blood_donation",
        serverSelectionTimeoutMS: 10000,
      })
      .then((instance) => {
        console.log("MongoDB connected successfully");
        return instance;
      })
      .catch((error: unknown) => {
        connectionPromise = null;
        console.error("MongoDB connection failed:", error);
        throw error;
      });
  }

  await connectionPromise;
};
