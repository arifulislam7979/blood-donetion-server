import dotenv from "dotenv";

dotenv.config();

const mongoUri = process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;

if (!mongoUri) {
  console.error("MONGO_URI is required in .env");
  process.exit(1);
}

// if (!jwtSecret) {
//   console.error("JWT_SECRET is required in .env");
//   process.exit(1);
// }

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri,
  jwtSecret,
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  nodeEnv: process.env.NODE_ENV || "development",
};