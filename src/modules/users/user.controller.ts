import type { NextFunction, Request, Response } from "express";
import { UserService } from "./user.service.js";
import type { UserRole, UserStatus } from "./user.interface.js";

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
    const { role, status, bloodGroup, districtId, upazilaId } = req.query;

    const filters: {
      role?: UserRole;
      status?: UserStatus;
      bloodGroup?: string;
      districtId?: number;
      upazilaId?: number;
    } = {};

    if (typeof role === "string") filters.role = role as UserRole;
    if (typeof status === "string") filters.status = status as UserStatus;
    if (typeof bloodGroup === "string") filters.bloodGroup = bloodGroup;
    if (typeof districtId === "string") filters.districtId = Number(districtId);
    if (typeof upazilaId === "string") filters.upazilaId = Number(upazilaId);

    const result = await UserService.getAllUsersFromDB(filters);

    res.status(200).json({
      success: true,
      message: "Users retrieved successfully",
      data: result,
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
  getUserById,
  updateUserProfile,
  updateUserRoleOrStatus,
};