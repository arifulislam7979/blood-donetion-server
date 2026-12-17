import { Router } from "express";
import { UserController } from "./user.controller.js";

const router = Router();

router.post("/", UserController.createUser);
router.get("/", UserController.getAllUsers);
router.get("/:id", UserController.getUserById);
router.patch("/:id", UserController.updateUserProfile);
router.patch("/:id/status-role", UserController.updateUserRoleOrStatus);

export const UserRoutes = router;