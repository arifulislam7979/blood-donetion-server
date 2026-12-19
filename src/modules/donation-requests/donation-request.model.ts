import { Schema, model } from "mongoose";
import {
  BLOOD_GROUPS,
  DONATION_REQUEST_STATUSES,
  type IDonationRequest,
} from "./donation-request.interface.js";

const donationRequestSchema = new Schema<IDonationRequest>(
  {
    requesterId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    requesterName: {
      type: String,
      required: true,
      trim: true,
    },
    requesterEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    recipientName: {
      type: String,
      required: true,
      trim: true,
    },
    recipientDistrict: {
      type: String,
      required: true,
      trim: true,
    },
    recipientUpazila: {
      type: String,
      required: true,
      trim: true,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
    },
    fullAddress: {
      type: String,
      required: true,
      trim: true,
    },
    donationDate: {
      type: String,
      required: true,
      trim: true,
    },
    donationTime: {
      type: String,
      required: true,
      trim: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    requestMessage: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: DONATION_REQUEST_STATUSES,
      default: "pending",
    },
    donorName: {
      type: String,
      default: null,
    },
    donorEmail: {
      type: String,
      default: null,
    },
  },
  {
    collection: "donationRequests",
    timestamps: true,
  }
);

export const DonationRequest = model<IDonationRequest>(
  "DonationRequest",
  donationRequestSchema,
  "donationRequests"
);
