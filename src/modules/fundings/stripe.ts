import Stripe from "stripe";
import "../../config/env.js";
import { createHttpError } from "../../utils/http-error.js";

let stripeClient: Stripe | null = null;

/**
 * Lazily creates the Stripe client after dotenv has loaded `.env` so missing
 * credentials surface as a clear API error instead of crashing the process.
 */
export function getStripe(): Stripe {
  if (stripeClient) return stripeClient;

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw createHttpError(500, "Stripe is not configured on the server.");
  }

  stripeClient = new Stripe(secretKey);
  return stripeClient;
}
