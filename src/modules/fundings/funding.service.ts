import type { AuthenticatedUser } from "../../middleware/auth.js";
import { env } from "../../config/env.js";
import { createHttpError } from "../../utils/http-error.js";
import { buildPaginationMeta } from "../../utils/pagination.js";
import {
  FUNDING_CURRENCY,
  FUNDING_STATUS_PAID,
  type FundingDto,
  type FundingListResult,
  type IFunding,
} from "./funding.interface.js";
import { Funding } from "./funding.model.js";
import { getStripe } from "./stripe.js";

const MIN_CHECKOUT_AMOUNT_IN_CENTS = 50;
const MAX_CHECKOUT_AMOUNT_IN_CENTS = 99_999_999;

type FundingRecord = IFunding & { _id?: unknown };

function parseAmount(value: unknown): number {
  const amount =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.trim())
        : Number.NaN;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw createHttpError(400, "Please enter a valid donation amount.");
  }

  return Math.round(amount * 100) / 100;
}

function parseSessionId(value: unknown): string {
  const sessionId = typeof value === "string" ? value.trim() : "";
  if (!sessionId) {
    throw createHttpError(400, "A Stripe checkout session ID is required.");
  }
  return sessionId;
}

function getClientUrl(): string {
  const raw = (process.env.CLIENT_URL || env.clientUrl || "http://localhost:3000")
    .split(",")[0]
    ?.trim();
  return (raw || "http://localhost:3000").replace(/\/+$/, "");
}

function serializeFunding(record: FundingRecord): FundingDto {
  const createdAt =
    record.createdAt instanceof Date
      ? record.createdAt
      : record.createdAt
        ? new Date(record.createdAt)
        : new Date();

  return {
    id: String(record._id ?? ""),
    userId: record.userId,
    userName: record.userName,
    userEmail: record.userEmail,
    amount: Number.isFinite(record.amount) ? record.amount : 0,
    currency: record.currency || FUNDING_CURRENCY,
    stripeSessionId: record.stripeSessionId,
    status: record.status || FUNDING_STATUS_PAID,
    createdAt: Number.isNaN(createdAt.getTime())
      ? new Date().toISOString()
      : createdAt.toISOString(),
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === 11000
  );
}

async function createCheckoutSession(
  user: AuthenticatedUser,
  rawAmount: unknown
): Promise<string> {
  const amount = parseAmount(rawAmount);
  const amountInCents = Math.round(amount * 100);

  if (amountInCents < MIN_CHECKOUT_AMOUNT_IN_CENTS) {
    throw createHttpError(400, "The minimum donation amount is $0.50.");
  }
  if (amountInCents > MAX_CHECKOUT_AMOUNT_IN_CENTS) {
    throw createHttpError(400, "The donation amount is too large.");
  }

  const clientUrl = getClientUrl();

  let session;
  try {
    session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: FUNDING_CURRENCY,
            product_data: {
              name: "BloodBridge Community Fund Donation",
              description:
                "Contribution to the BloodBridge community fund and donor network.",
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        },
      ],
      ...(user.email ? { customer_email: user.email } : {}),
      metadata: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
      },
      success_url: `${clientUrl}/funding?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/funding?canceled=true`,
    });
  } catch (error) {
    console.error("Stripe checkout session creation failed:", error);
    throw createHttpError(
      502,
      "We couldn't start the Stripe checkout. Please try again."
    );
  }

  if (!session.url) {
    throw createHttpError(502, "Stripe didn't return a checkout URL.");
  }

  return session.url;
}

async function confirmFunding(
  user: AuthenticatedUser,
  rawSessionId: unknown
): Promise<FundingDto> {
  const sessionId = parseSessionId(rawSessionId);

  const existing = await Funding.findOne({
    stripeSessionId: sessionId,
  }).lean<FundingRecord>();

  if (existing) {
    if (existing.userId && existing.userId !== user.id) {
      throw createHttpError(
        403,
        "This checkout session belongs to another account."
      );
    }
    return serializeFunding(existing);
  }

  let session;
  try {
    session = await getStripe().checkout.sessions.retrieve(sessionId);
  } catch (error) {
    console.error("Stripe checkout session retrieval failed:", error);
    throw createHttpError(400, "Invalid or expired checkout session.");
  }

  if (session.payment_status !== "paid") {
    throw createHttpError(
      400,
      "Payment has not been completed for this checkout session."
    );
  }

  const sessionUserId =
    typeof session.metadata?.userId === "string"
      ? session.metadata.userId
      : "";
  if (sessionUserId && sessionUserId !== user.id) {
    throw createHttpError(
      403,
      "This checkout session belongs to another account."
    );
  }

  const amountInCents =
    typeof session.amount_total === "number" ? session.amount_total : 0;
  if (!Number.isFinite(amountInCents) || amountInCents <= 0) {
    throw createHttpError(400, "Stripe didn't return a valid payment amount.");
  }

  const amount = Math.round(amountInCents) / 100;
  const currency = (session.currency || FUNDING_CURRENCY).toLowerCase();
  const userName =
    user.name ||
    session.metadata?.userName ||
    session.customer_details?.name ||
    "BloodBridge supporter";
  const userEmail =
    user.email ||
    session.metadata?.userEmail ||
    session.customer_details?.email ||
    "";

  try {
    const created = await Funding.create({
      userId: user.id,
      userName,
      userEmail,
      amount,
      currency,
      stripeSessionId: sessionId,
      status: FUNDING_STATUS_PAID,
      createdAt: new Date(),
    });

    return serializeFunding(created.toObject() as FundingRecord);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const duplicate = await Funding.findOne({
        stripeSessionId: sessionId,
      }).lean<FundingRecord>();
      if (duplicate) return serializeFunding(duplicate);
    }
    throw error;
  }
}

async function listPaidFundings(
  options: { page?: number } = {}
): Promise<FundingListResult> {
  const page = options.page ?? 1;
  const filter = { status: FUNDING_STATUS_PAID };
  const [total, rows, totals] = await Promise.all([
    Funding.countDocuments(filter),
    Funding.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * 10)
      .limit(10)
      .lean<FundingRecord[]>(),
    Funding.aggregate<{ _id: null; totalAmount: number }>([
      { $match: filter },
      { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
    ]),
  ]);

  const fundings = rows.map(serializeFunding);
  const totalAmount =
    Math.round((totals[0]?.totalAmount ?? 0) * 100) / 100;

  return {
    fundings,
    totalAmount,
    pagination: buildPaginationMeta(page, total),
  };
}

export const FundingService = {
  createCheckoutSession,
  confirmFunding,
  listPaidFundings,
};
