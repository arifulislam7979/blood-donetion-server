import { Router } from "express";
import { FundingController } from "./funding.controller.js";

const router = Router();

router.post(
  "/create-checkout-session",
  FundingController.createCheckoutSession
);
router.post("/confirm", FundingController.confirmFunding);
router.get("/", FundingController.getAllFundings);

export const FundingRoutes = router;
