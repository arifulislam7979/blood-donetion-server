import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";


interface AppError extends Error {
  statusCode?: number;
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  const statusCode = err.statusCode || 500;
  const message =
    env.nodeEnv === "production" && statusCode === 500
      ? "Internal server error"
      : err.message || "Something went wrong";

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.nodeEnv !== "production" && { stack: err.stack }),
  });
};