import { Router } from "express";
import { UserController } from "./user.controller.js";
import {
  requireActiveUser,
  requireRole,
  verifyJWT,
} from "../../middleware/auth.js";

const router = Router();

// Public endpoints (no JWT required).
router.get("/search-donors", UserController.searchDonors);

// Authenticated contact reveal for active donors only (email is never public).
router.get(
  "/:id/contact",
  verifyJWT,
  requireActiveUser,
  UserController.getDonorContact
);

// Admin-only user management.
router.post("/", verifyJWT, requireRole("admin"), UserController.createUser);
router.get("/", verifyJWT, requireRole("admin"), UserController.getAllUsers);
router.patch(
  "/:id/status-role",
  verifyJWT,
  requireRole("admin"),
  UserController.updateUserRoleOrStatus
);

// Authenticated profile view/update (self or admin) and admin action dispatch.
router.get(
  "/:id",
  verifyJWT,
  requireActiveUser,
  UserController.getUserById
);
router.patch(
  "/:id",
  verifyJWT,
  requireActiveUser,
  UserController.updateUserAction
);

export const UserRoutes = router;
