import type { NextFunction, Request, Response } from "express";
import { createHttpError } from "../../utils/http-error.js";
import {
  AI_DISCLAIMER,
  AiService,
  type ChatHistoryMessage,
  type ChatRole,
} from "./ai.service.js";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_ENTRY_LENGTH = 2000;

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

function normalizeRole(value: unknown): ChatRole | null {
  if (value === "user") return "user";
  if (value === "model" || value === "assistant" || value === "bot") {
    return "model";
  }
  return null;
}

function parseHistory(value: unknown): ChatHistoryMessage[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw createHttpError(400, "History must be an array of messages.");
  }

  const parsed: ChatHistoryMessage[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;

    const record = item as Record<string, unknown>;
    const role = normalizeRole(record.role);
    const rawContent =
      typeof record.content === "string"
        ? record.content
        : typeof record.text === "string"
          ? record.text
          : "";
    const content = rawContent.trim().slice(0, MAX_HISTORY_ENTRY_LENGTH);

    if (!role || !content) continue;
    parsed.push({ role, content });
  }

  return parsed.slice(-MAX_HISTORY_MESSAGES);
}

const chat = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = parseBody(req);
    const message = parseMessage(body.message);
    const history = parseHistory(body.history);
    const result = await AiService.chat(message, history);

    res.status(200).json({
      success: true,
      message: result.fallback
        ? "Fallback blood donation guidance returned"
        : "AI response generated successfully",
      reply: result.reply,
      fallback: result.fallback,
      data: {
        reply: result.reply,
        fallback: result.fallback,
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
