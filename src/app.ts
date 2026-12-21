import express, {
  type Application,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";
import { router } from "./routes/index.js";
import { createHttpError } from "./utils/http-error.js";


const app: Application = express();


const defaultAllowedOrigins = [
  "http://localhost:3000",
  "https://blood-donetion-client-omega.vercel.app",
];

const configuredOrigins = env.clientUrl
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([...configuredOrigins, ...defaultAllowedOrigins])
);

app.use(
  cors({
    origin: (origin, callback) => {
      const normalizedOrigin = origin?.replace(/\/+$/, "");
      if (!normalizedOrigin || allowedOrigins.includes(normalizedOrigin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));


app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Blood donation API server is running",
  });
});

// Ensure MongoDB is connected on every serverless invocation. Vercel may use
// `src/app.ts` as the Express entry and skip `src/index.ts`, so the connection
// must be guaranteed here instead of only in the server bootstrap file.
app.use(
  async (_req: Request, _res: Response, next: NextFunction) => {
    try {
      await connectDatabase();
      next();
    } catch {
      next(
        createHttpError(
          503,
          "Database is temporarily unavailable. Please try again."
        )
      );
    }
  }
);

app.use('/api/v1', router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
