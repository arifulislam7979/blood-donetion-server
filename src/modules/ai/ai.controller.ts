import type { NextFunction, Request, Response } from "express";
import { createHttpError } from "../../utils/http-error.js";
import { AI_DISCLAIMER, AiService } from "./ai.service.js";

const MAX_MESSAGE_LENGTH = 2000;

function parseBody(req: Request): Record<string, unknown> {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw createHttpError(400, "Invalid request body.");
  }
  return req.body as Record<string, unknown>;
}

function parseMessage(value: unknown): string {
  if (typeof value !== "string") {
    throw createHttpError(400, "A message is required.");
  }

  const message = value.trim();
  if (!message) {
    throw createHttpError(400, "Please enter a question for the assistant.");
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    throw createHttpError(
      400,
      `Your message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`
    );
  }

  return message;
}

function parseRawHistory(value: unknown): unknown {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw createHttpError(400, "History must be an array of messages.");
  }
  return value;
}

const chat = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = parseBody(req);
    const message = parseMessage(body.message);
    // Keep at most 6 short user/assistant turns; system/developer/tool roles
    // and any restricted entries are stripped before anything reaches the LLM.
    const history = AiService.sanitizeHistory(parseRawHistory(body.history));

    const result = AiService.isRestrictedRequest(message)
      ? AiService.createRefusalResult()
      : await AiService.chat(message, history);

    const refused = result.refused === true;

    res.status(200).json({
      success: true,
      refused,
      message: refused
        ? "Request declined by safety guardrails"
        : result.fallback
          ? "Fallback blood donation guidance returned"
          : "AI response generated successfully",
      reply: result.reply,
      fallback: result.fallback,
      data: {
        reply: result.reply,
        fallback: result.fallback,
        refused,
        disclaimer: AI_DISCLAIMER,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const AiController = {
  chat,
};
