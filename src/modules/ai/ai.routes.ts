import { Router } from "express";
import { AiController } from "./ai.controller.js";

const router = Router();

router.post("/chat", AiController.chat);

export const AiRoutes = router;
