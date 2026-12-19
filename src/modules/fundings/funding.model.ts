import { Schema, model } from "mongoose";
import {
  FUNDING_CURRENCY,
  FUNDING_STATUS_PAID,
  type IFunding,
} from "./funding.interface.js";

const fundingSchema = new Schema<IFunding>(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    userEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: FUNDING_CURRENCY,
      lowercase: true,
      trim: true,
    },
    stripeSessionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      default: FUNDING_STATUS_PAID,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "fundings",
    versionKey: false,
  }
);

export const Funding = model<IFunding>("Funding", fundingSchema, "fundings");
