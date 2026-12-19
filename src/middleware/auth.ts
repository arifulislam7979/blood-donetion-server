import type { Request } from "express";
import mongoose from "mongoose";
import { createHttpError } from "../utils/http-error.js";

export const AUTH_ROLES = ["donor", "volunteer", "admin"] as const;
export type AuthRole = (typeof AUTH_ROLES)[number];

export type AuthStatus = "active" | "blocked";

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  avatar: string | null;
  bloodGroup: string | null;
  district: string | null;
  upazila: string | null;
  role: AuthRole;
  status: AuthStatus;
};

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};

  return header.split(";").reduce<Record<string, string>>((cookies, part) => {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex === -1) return cookies;

    const key = part.slice(0, separatorIndex).trim();
    if (!key) return cookies;

    const rawValue = part.slice(separatorIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
    return cookies;
  }, {});
}

function getSessionToken(req: Request): string | null {
  const cookies = parseCookies(req.headers.cookie);
  const signedToken =
    cookies["__Secure-better-auth.session_token"] ??
    cookies["better-auth.session_token"];

  if (!signedToken) return null;

  const signatureSeparator = signedToken.lastIndexOf(".");
  return signatureSeparator > 0
    ? signedToken.slice(0, signatureSeparator)
    : signedToken;
}

function normalizeRole(value: unknown): AuthRole {
  return value === "admin" || value === "volunteer" || value === "donor"
    ? value
    : "donor";
}

function normalizeStatus(value: unknown): AuthStatus {
  return value === "blocked" ? "blocked" : "active";
}

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readOptionalText(value: unknown): string | null {
  const text = readText(value);
  return text.length > 0 ? text : null;
}

/**
 * Resolve the signed-in Better Auth user from the session cookie. Better Auth
 * stores sessions in the shared `session` collection and the signed cookie
 * contains `<session token>.<signature>`.
 */
export async function resolveSessionUser(
  req: Request
): Promise<AuthenticatedUser | null> {
  const token = getSessionToken(req);
  if (!token) return null;

  const db = mongoose.connection.db;
  if (!db) return null;

  const session = await db.collection("session").findOne({ token });
  if (!session) return null;

  const rawExpiresAt = (session as Record<string, unknown>).expiresAt;
  const expiresAt =
    rawExpiresAt instanceof Date
      ? rawExpiresAt
      : new Date(typeof rawExpiresAt === "string" ? rawExpiresAt : "");
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    return null;
  }

  const userId = (session as Record<string, unknown>).userId;
  const user = await db
    .collection("user")
    .findOne({ _id: new mongoose.Types.ObjectId(String(userId)) });
  if (!user) return null;

  const record = user as Record<string, unknown>;
  const image = readOptionalText(record.image) ?? readOptionalText(record.avatar);
  return {
    id: String(record._id ?? ""),
    name: readText(record.name) || "BloodBridge member",
    email: readText(record.email),
    emailVerified: record.emailVerified === true,
    image,
    avatar: readOptionalText(record.avatar) ?? image,
    bloodGroup: readOptionalText(record.bloodGroup),
    district: readOptionalText(record.district),
    upazila: readOptionalText(record.upazila),
    role: normalizeRole(record.role),
    status: normalizeStatus(record.status),
  };
}

export async function requireActiveUser(
  req: Request
): Promise<AuthenticatedUser> {
  const user = await resolveSessionUser(req);
  if (!user) {
    throw createHttpError(401, "You need to sign in to continue.");
  }
  if (user.status === "blocked") {
    throw createHttpError(403, "This account has been blocked.");
  }
  return user;
}
