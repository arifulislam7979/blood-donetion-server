import dotenv from "dotenv";

dotenv.config();

const mongoUri = process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;

if (!mongoUri) {
  console.error("MONGODB_URI is required in .env");
  process.exit(1);
}

// Verified against https://ai.google.dev/gemini-api/docs/models
// (Gemini 3.5 Flash-Lite is listed as a stable, current flash-lite model).
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const GEMINI_MODEL_PATTERN = /^[a-z0-9][a-z0-9._-]*$/i;

function readGeminiModel(): string {
  const configured = (process.env.GEMINI_MODEL || "")
    .trim()
    .replace(/^models\//, "");

  if (!configured) return DEFAULT_GEMINI_MODEL;
  if (!GEMINI_MODEL_PATTERN.test(configured)) {
    console.warn(
      `[env] Ignoring invalid GEMINI_MODEL value; using default "${DEFAULT_GEMINI_MODEL}".`
    );
    return DEFAULT_GEMINI_MODEL;
  }
  return configured;
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri,
  jwtSecret,
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  nodeEnv: process.env.NODE_ENV || "development",
  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
  geminiModel: readGeminiModel(),
};