import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from "jose";
import { env } from "../config/env.js";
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

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser | undefined;
    }
  }
}

const DEFAULT_CLIENT_URL = "http://localhost:3000";

/**
 * Better Auth signs API tokens with the `jwt` plugin and publishes the public
 * keys at `<web origin>/api/auth/jwks`. `CLIENT_URL` may contain a
 * comma-separated list of web origins; the first one hosts the auth endpoints.
 */
function resolveClientOrigin(): string {
  const origin = env.clientUrl
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .find(Boolean);

  return origin || DEFAULT_CLIENT_URL;
}

function resolveJwksUrl(): string {
  return `${resolveClientOrigin()}/api/auth/jwks`;
}

const remoteJwks = createRemoteJWKSet(new URL(resolveJwksUrl()));

const JWT_ALGORITHMS = ["EdDSA", "ES256", "RS256"] as const;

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

function mapPayloadToUser(
  payload: Record<string, unknown>
): AuthenticatedUser | null {
  const id = readText(payload.id) || readText(payload.sub);
  const email = readText(payload.email);
  if (!id || !email) return null;

  const image = readOptionalText(payload.image) ?? readOptionalText(payload.avatar);
  const avatar = readOptionalText(payload.avatar) ?? image;

  return {
    id,
    name: readText(payload.name) || "BloodBridge member",
    email,
    emailVerified: payload.emailVerified === true,
    image,
    avatar,
    bloodGroup: readOptionalText(payload.bloodGroup),
    district: readOptionalText(payload.district),
    upazila: readOptionalText(payload.upazila),
    role: normalizeRole(payload.role),
    status: normalizeStatus(payload.status),
  };
}

/**
 * Verifies the `Authorization: Bearer <token>` JWT issued by Better Auth's
 * `/api/auth/token` endpoint against the project's public JWKS endpoint and
 * attaches the decoded user (`id`, `email`, `role`, `status`, ...) to
 * `req.user`.
 */
export async function verifyJWT(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authorization = req.headers.authorization;
  const match =
    typeof authorization === "string"
      ? /^Bearer\s+(.+)$/i.exec(authorization.trim())
      : null;
  const token = match?.[1]?.trim();

  if (!token) {
    next(createHttpError(401, "You need to sign in to continue."));
    return;
  }

  let payload: unknown;
  try {
    const verified = await jwtVerify(token, remoteJwks, {
      algorithms: [...JWT_ALGORITHMS],
    });
    payload = verified.payload;
  } catch (error) {
    if (error instanceof joseErrors.JWTExpired) {
      next(
        createHttpError(401, "Your session has expired. Please sign in again.")
      );
      return;
    }
    if (error instanceof joseErrors.JOSEError) {
      next(createHttpError(401, "Invalid authentication token."));
      return;
    }
    next(
      createHttpError(
        503,
        "Authentication service is temporarily unavailable. Please try again."
      )
    );
    return;
  }

  const user =
    payload && typeof payload === "object"
      ? mapPayloadToUser(payload as Record<string, unknown>)
      : null;

  if (!user) {
    next(createHttpError(401, "Invalid authentication token."));
    return;
  }

  req.user = user;
  next();
}

/**
 * Rejects blocked accounts after `verifyJWT` has attached `req.user`.
 */
export function requireActiveUser(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const user = req.user;
  if (!user) {
    next(createHttpError(401, "You need to sign in to continue."));
    return;
  }
  if (user.status === "blocked") {
    next(createHttpError(403, "This account has been blocked."));
    return;
  }
  next();
}

/**
 * Requires an authenticated, active user whose role is in the allowed list.
 */
export function requireRole(...roles: AuthRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(createHttpError(401, "You need to sign in to continue."));
      return;
    }
    if (user.status === "blocked") {
      next(createHttpError(403, "This account has been blocked."));
      return;
    }
    if (!roles.includes(user.role)) {
      next(
        createHttpError(
          403,
          "You don't have permission to perform this action."
        )
      );
      return;
    }
    next();
  };
}

/**
 * Returns the verified, active user for use inside route handlers. Route
 * definitions must run `verifyJWT` (and normally `requireActiveUser`) first.
 */
export function getActiveUser(req: Request): AuthenticatedUser {
  const user = req.user;
  if (!user) {
    throw createHttpError(401, "You need to sign in to continue.");
  }
  if (user.status === "blocked") {
    throw createHttpError(403, "This account has been blocked.");
  }
  return user;
}
