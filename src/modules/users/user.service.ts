import { User } from "./user.model.js";
import type { IUser, UserRole, UserStatus } from "./user.interface.js";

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
      | "avatar"
      | "bloodGroup"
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
  getAllUsersFromDB,
  getUserByIdFromDB,
  getUserByEmailFromDB,
  updateUserProfileInDB,
  updateUserRoleOrStatusInDB,
};