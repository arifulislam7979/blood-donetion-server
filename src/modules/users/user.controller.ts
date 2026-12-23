import type { NextFunction, Request, Response } from "express";
import { getActiveUser, type AuthenticatedUser } from "../../middleware/auth.js";
import { createHttpError } from "../../utils/http-error.js";
import {
  isAccountStatusFilter,
  isAdminUserAction,
  isBloodGroup,
  type AccountStatusFilter,
  type BloodGroup,
  type UserRole,
  type UserStatus,
} from "./user.interface.js";
import { parsePaginationQuery } from "../../utils/pagination.js";
import { UserService } from "./user.service.js";

type ProfileUpdatePayload = {
  name?: string;
  image?: string | null;
  avatar?: string;
  bloodGroup?: BloodGroup | "";
  district?: string;
  upazila?: string;
  districtId?: number;
  upazilaId?: number;
  phone?: string;
  lastDonationDate?: Date | null;
  isAvailable?: boolean;
};

function parseProfileUpdateBody(
  body: Record<string, unknown>
): ProfileUpdatePayload {
  if (Object.prototype.hasOwnProperty.call(body, "email")) {
    throw createHttpError(400, "Email cannot be changed.");
  }
  if (
    Object.prototype.hasOwnProperty.call(body, "role") ||
    Object.prototype.hasOwnProperty.call(body, "status")
  ) {
    throw createHttpError(
      403,
      "Role and account status can only be changed by an admin."
    );
  }

  const update: ProfileUpdatePayload = {};
  let hasField = false;

  if (body.name !== undefined) {
    if (typeof body.name !== "string") {
      throw createHttpError(400, "Name must be a string.");
    }
    const name = body.name.trim();
    if (name.length < 2) {
      throw createHttpError(400, "Name must be at least 2 characters.");
    }
    if (name.length > 100) {
      throw createHttpError(400, "Name must be 100 characters or fewer.");
    }
    update.name = name;
    hasField = true;
  }

  if (body.image !== undefined) {
    if (body.image !== null && typeof body.image !== "string") {
      throw createHttpError(400, "Image must be a string or null.");
    }
    update.image =
      typeof body.image === "string" ? body.image.trim() : null;
    hasField = true;
  }

  for (const key of ["avatar", "district", "upazila", "phone"] as const) {
    const value = body[key];
    if (value === undefined) continue;
    if (typeof value !== "string") {
      throw createHttpError(400, `${key} must be a string.`);
    }
    update[key] = value.trim();
    hasField = true;
  }

  if (body.bloodGroup !== undefined) {
    if (body.bloodGroup !== "" && !isBloodGroup(body.bloodGroup)) {
      throw createHttpError(400, "Please choose a valid blood group.");
    }
    update.bloodGroup = body.bloodGroup;
    hasField = true;
  }

  for (const key of ["districtId", "upazilaId"] as const) {
    const value = body[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw createHttpError(400, `${key} must be a number.`);
    }
    update[key] = value;
    hasField = true;
  }

  if (body.lastDonationDate !== undefined) {
    if (body.lastDonationDate === null || body.lastDonationDate === "") {
      update.lastDonationDate = null;
    } else {
      const raw = body.lastDonationDate;
      const date = new Date(
        typeof raw === "string" || typeof raw === "number" ? raw : Number.NaN
      );
      if (Number.isNaN(date.getTime())) {
        throw createHttpError(400, "Please choose a valid donation date.");
      }
      update.lastDonationDate = date;
    }
    hasField = true;
  }

  if (body.isAvailable !== undefined) {
    if (typeof body.isAvailable !== "boolean") {
      throw createHttpError(400, "isAvailable must be a boolean.");
    }
    update.isAvailable = body.isAvailable;
    hasField = true;
  }

  if (!hasField) {
    throw createHttpError(
      400,
      "Please provide at least one profile field to update."
    );
  }

  return update;
}

const createUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await UserService.createUserInDB(req.body);
    res.status(201).json({
      success: true,
      message: "User created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getAllUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getActiveUser(req);

    if (user.role !== "admin") {
      throw createHttpError(403, "Only admins can manage users.");
    }

    const statusQuery = req.query.status;
    let status: unknown = "all";
    if (typeof statusQuery === "string") {
      status = statusQuery === "" ? "all" : statusQuery;
    } else if (statusQuery !== undefined) {
      status = statusQuery;
    }

    if (!isAccountStatusFilter(status)) {
      throw createHttpError(400, "Invalid status filter.");
    }

    const { page } = parsePaginationQuery({
      page: req.query.page,
      limit: req.query.limit,
      pageSize: req.query.pageSize,
    });

    const data = await UserService.listUsersFromDB({
      status: status as AccountStatusFilter,
      page,
    });

    res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data,
      pagination: data.pagination,
    });
  } catch (error) {
    next(error);
  }
};

function readOptionalFilter(
  value: unknown,
  label: string
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw createHttpError(400, `${label} must be a string.`);
  }

  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 100) {
    throw createHttpError(400, `${label} must be 100 characters or fewer.`);
  }
  return trimmed;
}

const searchDonors = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const bloodGroup = req.query.bloodGroup;
    if (!isBloodGroup(bloodGroup)) {
      throw createHttpError(400, "Please choose a valid blood group.");
    }

    const district = readOptionalFilter(req.query.district, "District");
    const upazila = readOptionalFilter(req.query.upazila, "Upazila");

    const { page } = parsePaginationQuery({
      page: req.query.page,
      limit: req.query.limit,
      pageSize: req.query.pageSize,
    });

    const data = await UserService.searchDonorsFromDB({
      bloodGroup,
      ...(district ? { district } : {}),
      ...(upazila ? { upazila } : {}),
      page,
    });

    res.status(200).json({
      success: true,
      message: "Donors retrieved successfully",
      ...data,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getDonorContact = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    getActiveUser(req);
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const contact = await UserService.getDonorContactFromDB(id);

    if (!contact) {
      throw createHttpError(404, "This donor is not available for contact.");
    }

    res.status(200).json({
      success: true,
      message: "Donor contact retrieved successfully",
      data: contact,
    });
  } catch (error) {
    next(error);
  }
};

async function updateProfileForActor(
  req: Request,
  res: Response,
  actor: AuthenticatedUser
): Promise<void> {
  const id = req.params.id as string;

  if (actor.id !== id && actor.role !== "admin") {
    throw createHttpError(403, "You can only update your own profile.");
  }

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw createHttpError(400, "Invalid request body.");
  }

  const updates = parseProfileUpdateBody(req.body as Record<string, unknown>);
  const result = await UserService.updateUserProfileInDB(id, updates);

  if (!result) {
    throw createHttpError(404, "User not found.");
  }

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    data: result,
  });
}

/**
 * `PATCH /users/:id` either applies an admin action (`{ action }`) or updates
 * a user's own profile fields. `email`, `role` and `status` are not editable
 * through this endpoint.
 */
const updateUserAction = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const actor = getActiveUser(req);

    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      throw createHttpError(400, "Invalid request body.");
    }

    const body = req.body as Record<string, unknown>;

    if (!Object.prototype.hasOwnProperty.call(body, "action")) {
      await updateProfileForActor(req, res, actor);
      return;
    }

    if (actor.role !== "admin") {
      throw createHttpError(403, "Only admins can manage users.");
    }

    const action = body.action;
    if (!isAdminUserAction(action)) {
      throw createHttpError(400, "Please choose a valid user action.");
    }

    const id = req.params.id as string;
    const result = await UserService.applyAdminUserActionInDB(
      actor.id,
      id,
      action
    );

    if (result.outcome === "not_found") {
      throw createHttpError(404, "User not found.");
    }
    if (result.outcome === "forbidden") {
      throw createHttpError(403, result.message);
    }
    if (result.outcome === "conflict") {
      throw createHttpError(409, result.message);
    }

    res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: { user: result.user },
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = getActiveUser(req);
    const id = req.params.id as string;

    if (actor.role !== "admin" && actor.id !== id) {
      throw createHttpError(403, "You can only view your own profile.");
    }

    const result = await UserService.getUserByIdFromDB(id);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "User retrieved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateUserProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const actor = getActiveUser(req);
    await updateProfileForActor(req, res, actor);
  } catch (error) {
    next(error);
  }
};

const updateUserRoleOrStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const actor = getActiveUser(req);

    if (actor.role !== "admin") {
      throw createHttpError(403, "Only admins can manage users.");
    }

    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      throw createHttpError(400, "Invalid request body.");
    }

    const body = req.body as Record<string, unknown>;
    const update: { role?: UserRole; status?: UserStatus } = {};

    if (body.role !== undefined) {
      if (
        body.role !== "donor" &&
        body.role !== "volunteer" &&
        body.role !== "admin"
      ) {
        throw createHttpError(400, "Please choose a valid role.");
      }
      update.role = body.role;
    }

    if (body.status !== undefined) {
      if (body.status !== "active" && body.status !== "blocked") {
        throw createHttpError(400, "Please choose a valid account status.");
      }
      update.status = body.status;
    }

    if (update.role === undefined && update.status === undefined) {
      throw createHttpError(
        400,
        "Please provide a role or account status to update."
      );
    }

    const id = req.params.id as string;
    if (actor.id === id) {
      throw createHttpError(
        403,
        "You cannot change your own role or account status."
      );
    }

    const result = await UserService.updateUserRoleOrStatusInDB(id, update);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const UserController = {
  createUser,
  getAllUsers,
  searchDonors,
  getDonorContact,
  updateUserAction,
  getUserById,
  updateUserProfile,
  updateUserRoleOrStatus,
};
