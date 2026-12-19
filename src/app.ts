import express, { type Application, type Request, type Response } from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";
import { router } from "./routes/index.js";


const app: Application = express();


const allowedOrigins = env.clientUrl
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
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
app.use('/api/v1', router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;