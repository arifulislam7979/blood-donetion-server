import type { NextFunction, Request, Response } from "express";
import { requireActiveUser } from "../../middleware/auth.js";
import { createHttpError } from "../../utils/http-error.js";
import {
  isAccountStatusFilter,
  isAdminUserAction,
  isBloodGroup,
  type AccountStatusFilter,
  type UserRole,
  type UserStatus,
} from "./user.interface.js";
import { parsePaginationQuery } from "../../utils/pagination.js";
import { UserService } from "./user.service.js";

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
    const user = await requireActiveUser(req);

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

const updateUserAction = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const actor = await requireActiveUser(req);

    if (actor.role !== "admin") {
      throw createHttpError(403, "Only admins can manage users.");
    }

    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      throw createHttpError(400, "Invalid request body.");
    }

    const action = (req.body as Record<string, unknown>).action;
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
    const id = req.params.id as string;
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
    const id = req.params.id as string;
    const result = await UserService.updateUserProfileInDB(id, req.body);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: result,
    });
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
    const id = req.params.id as string;
    const { role, status } = req.body;
    const result = await UserService.updateUserRoleOrStatusInDB(id, {
      ...(role && { role }),
      ...(status && { status }),
    });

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
  updateUserAction,
  getUserById,
  updateUserProfile,
  updateUserRoleOrStatus,
};
