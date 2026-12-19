import { Schema, model } from "mongoose";
import {
  BLOOD_GROUPS,
  USER_ROLES,
  USER_STATUSES,
  type IUser,
} from "./user.interface.js";

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      select: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    image: {
      type: String,
      default: null,
    },
    avatar: {
      type: String,
      default: "",
    },
    bloodGroup: {
      type: String,
      enum: [...BLOOD_GROUPS, ""],
      default: "",
    },
    districtId: {
      type: Number,
    },
    upazilaId: {
      type: Number,
    },
    district: {
      type: String,
      default: "",
    },
    upazila: {
      type: String,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: "donor",
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: "active",
    },
    lastDonationDate: {
      type: Date,
      default: null,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: "user",
    timestamps: true,
  }
);

export const User = model<IUser>("user", userSchema);
