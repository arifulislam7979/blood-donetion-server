import { Types, type QueryFilter } from "mongoose";
import {
  buildPaginationMeta,
  type PaginationMeta,
} from "../../utils/pagination.js";
import {
  BLOOD_GROUPS,
  isAdminUserAction,
  type AccountStatusFilter,
  type AdminUser,
  type AdminUserAction,
  type BloodGroup,
  type DonorContact,
  type IUser,
  type PublicDonor,
  type UserRole,
  type UserStatus,
} from "./user.interface.js";
import { User } from "./user.model.js";

export {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  parsePaginationQuery,
  type PaginationMeta,
} from "../../utils/pagination.js";

type UserRecord = {
  _id: unknown;
  name?: unknown;
  email?: unknown;
  emailVerified?: unknown;
  image?: unknown;
  avatar?: unknown;
  bloodGroup?: unknown;
  district?: unknown;
  upazila?: unknown;
  role?: unknown;
  status?: unknown;
};

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readOptionalString(value: unknown): string | null {
  const text = readString(value);
  return text.length > 0 ? text : null;
}

function normalizeRole(value: unknown): UserRole {
  return value === "admin" || value === "volunteer" || value === "donor"
    ? value
    : "donor";
}

function normalizeStatus(value: unknown): UserStatus {
  return value === "blocked" ? "blocked" : "active";
}

function mapAdminUser(doc: UserRecord): AdminUser {
  const image =
    readOptionalString(doc.image) ?? readOptionalString(doc.avatar);
  const avatar = readOptionalString(doc.avatar) ?? image;

  return {
    id: String(doc._id),
    name: readString(doc.name) || "BloodBridge member",
    email: readString(doc.email),
    emailVerified: doc.emailVerified === true,
    image,
    avatar,
    bloodGroup: readOptionalString(doc.bloodGroup),
    district: readOptionalString(doc.district),
    upazila: readOptionalString(doc.upazila),
    role: normalizeRole(doc.role),
    status: normalizeStatus(doc.status),
  };
}

function mapPublicDonor(
  doc: UserRecord,
  fallbackBloodGroup: string
): PublicDonor {
  const image = readOptionalString(doc.image) ?? readOptionalString(doc.avatar);
  const avatar = readOptionalString(doc.avatar) ?? image;

  return {
    id: String(doc._id),
    name: readString(doc.name) || "BloodBridge donor",
    avatar,
    image,
    bloodGroup: readOptionalString(doc.bloodGroup) ?? fallbackBloodGroup,
    district: readOptionalString(doc.district),
    upazila: readOptionalString(doc.upazila),
  };
}

function toObjectId(id: string): Types.ObjectId | null {
  return /^[0-9a-fA-F]{24}$/.test(id) ? new Types.ObjectId(id) : null;
}

const searchDonorsFromDB = async (options: {
  bloodGroup: BloodGroup;
  district?: string;
  upazila?: string;
  page: number;
}): Promise<{
  donors: PublicDonor[];
  total: number;
  limited: boolean;
  pagination: PaginationMeta;
}> => {
  const filter: QueryFilter<IUser> = {
    status: "active",
    role: "donor",
    bloodGroup: options.bloodGroup,
  };

  if (options.district) filter.district = options.district;
  if (options.upazila) filter.upazila = options.upazila;

  const [total, docs] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter, {
      name: 1,
      image: 1,
      avatar: 1,
      bloodGroup: 1,
      district: 1,
      upazila: 1,
    })
      .sort({ createdAt: -1, _id: 1 })
      .skip((options.page - 1) * 10)
      .limit(10)
      .lean(),
  ]);

  return {
    donors: docs.map((doc) =>
      mapPublicDonor(doc as UserRecord, options.bloodGroup)
    ),
    total,
    limited: total > options.page * 10,
    pagination: buildPaginationMeta(options.page, total),
  };
};

const getDonorContactFromDB = async (
  id: string
): Promise<DonorContact | null> => {
  const objectId = toObjectId(id);
  if (!objectId) return null;

  const doc = (await User.findOne(
    {
      _id: objectId,
      role: "donor",
      status: "active",
      bloodGroup: { $in: BLOOD_GROUPS },
    },
    { name: 1, email: 1 }
  ).lean()) as UserRecord | null;

  if (!doc) return null;

  const email = readString(doc.email);
  if (!email) return null;

  return {
    id: String(doc._id),
    name: readString(doc.name) || "BloodBridge donor",
    email,
  };
};

const listUsersFromDB = async (options: {
  status: AccountStatusFilter;
  page: number;
}): Promise<{ users: AdminUser[]; pagination: PaginationMeta }> => {
  const filter: QueryFilter<IUser> = {};

  if (options.status === "blocked") {
    filter.status = "blocked";
  } else if (options.status === "active") {
    filter.status = { $ne: "blocked" };
  }

  const [total, docs] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter, {
      name: 1,
      email: 1,
      emailVerified: 1,
      image: 1,
      avatar: 1,
      bloodGroup: 1,
      district: 1,
      upazila: 1,
      role: 1,
      status: 1,
      createdAt: 1,
    })
      .sort({ createdAt: -1, _id: 1 })
      .skip((options.page - 1) * 10)
      .limit(10)
      .lean(),
  ]);

  return {
    users: docs.map((doc) => mapAdminUser(doc as UserRecord)),
    pagination: buildPaginationMeta(options.page, total),
  };
};

export type AdminUserActionOutcome =
  | { outcome: "updated"; user: AdminUser }
  | { outcome: "not_found" }
  | { outcome: "forbidden"; message: string }
  | { outcome: "conflict"; message: string };

const applyAdminUserActionInDB = async (
  actorId: string,
  targetId: string,
  action: AdminUserAction
): Promise<AdminUserActionOutcome> => {
  if (!isAdminUserAction(action)) {
    return { outcome: "conflict", message: "Unsupported user action." };
  }

  const objectId = toObjectId(targetId);
  if (!objectId) return { outcome: "not_found" };

  const existing = await User.findById(objectId).lean();
  if (!existing) return { outcome: "not_found" };

  const target = mapAdminUser(existing as UserRecord);

  // No admin may change their own role or account status.
  if (actorId === target.id) {
    return {
      outcome: "forbidden",
      message: "You cannot change your own role or account status.",
    };
  }

  const removesActiveAdmin =
    target.role === "admin" &&
    target.status === "active" &&
    (action === "block" || action === "make-volunteer");

  if (removesActiveAdmin) {
    const activeAdmins = await User.countDocuments({
      role: "admin",
      status: { $ne: "blocked" },
    });

    if (activeAdmins <= 1) {
      return {
        outcome: "conflict",
        message: "At least one active admin must remain.",
      };
    }
  }

  let update: { role?: UserRole; status?: UserStatus } | null = null;

  switch (action) {
    case "block":
      if (target.status === "blocked") {
        return {
          outcome: "conflict",
          message: "This user is already blocked.",
        };
      }
      update = { status: "blocked" };
      break;
    case "unblock":
      if (target.status === "active") {
        return { outcome: "conflict", message: "This user is already active." };
      }
      update = { status: "active" };
      break;
    case "make-volunteer":
      if (target.role === "volunteer") {
        return {
          outcome: "conflict",
          message: "This user is already a volunteer.",
        };
      }
      update = { role: "volunteer" };
      break;
    case "make-admin":
      if (target.role === "admin") {
        return {
          outcome: "conflict",
          message: "This user is already an admin.",
        };
      }
      update = { role: "admin" };
      break;
  }

  if (!update) {
    return { outcome: "conflict", message: "Unsupported user action." };
  }

  const updated = await User.findByIdAndUpdate(
    objectId,
    { $set: update },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) return { outcome: "not_found" };

  return { outcome: "updated", user: mapAdminUser(updated as UserRecord) };
};

const createUserInDB = async (payload: Partial<IUser>) => {
  if (!payload.email) {
    const error = new Error("Email is required") as Error & {
      statusCode?: number;
    };
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = payload.email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    const error = new Error("User with this email already exists") as Error & {
      statusCode?: number;
    };
    error.statusCode = 409;
    throw error;
  }

  const user = await User.create({
    ...payload,
    email: normalizedEmail,
    role: "donor",
    status: "active",
  });

  const userObj = user.toObject();
  delete (userObj as Partial<IUser>).password;
  return userObj;
};

const getAllUsersFromDB = async (filters: {
  role?: UserRole;
  status?: UserStatus;
  bloodGroup?: string;
  districtId?: number;
  upazilaId?: number;
}) => {
  const query: Record<string, unknown> = {};

  if (filters.role) query.role = filters.role;
  if (filters.status) query.status = filters.status;
  if (filters.bloodGroup) query.bloodGroup = filters.bloodGroup;
  if (filters.districtId) query.districtId = filters.districtId;
  if (filters.upazilaId) query.upazilaId = filters.upazilaId;

  return User.find(query).sort({ createdAt: -1 });
};

const getUserByIdFromDB = async (id: string) => {
  return User.findById(id);
};

const getUserByEmailFromDB = async (email: string) => {
  return User.findOne({ email: email.toLowerCase() });
};

const updateUserProfileInDB = async (
  id: string,
  payload: Partial<
    Pick<
      IUser,
      | "name"
      | "image"
      | "avatar"
      | "bloodGroup"
      | "district"
      | "upazila"
      | "districtId"
      | "upazilaId"
      | "phone"
      | "lastDonationDate"
      | "isAvailable"
    >
  >
) => {
  return User.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });
};

const updateUserRoleOrStatusInDB = async (
  id: string,
  payload: { role?: UserRole; status?: UserStatus }
) => {
  return User.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });
};

export const UserService = {
  createUserInDB,
  listUsersFromDB,
  searchDonorsFromDB,
  getDonorContactFromDB,
  applyAdminUserActionInDB,
  getAllUsersFromDB,
  getUserByIdFromDB,
  getUserByEmailFromDB,
  updateUserProfileInDB,
  updateUserRoleOrStatusInDB,
};
