import { Router } from "express";
import { FundingController } from "./funding.controller.js";
import { requireActiveUser, verifyJWT } from "../../middleware/auth.js";

const router = Router();

router.use(verifyJWT, requireActiveUser);

router.post(
  "/create-checkout-session",
  FundingController.createCheckoutSession
);
router.post("/confirm", FundingController.confirmFunding);
router.get("/", FundingController.getAllFundings);

export const FundingRoutes = router;
