import { Router } from "express";
import { DonationRequestController } from "./donation-request.controller.js";

const router = Router();

router.post("/", DonationRequestController.createDonationRequest);
router.get("/public", DonationRequestController.getPublicDonationRequests);
router.get("/", DonationRequestController.getAllDonationRequests);
router.get("/:id", DonationRequestController.getDonationRequestById);
router.patch(
  "/:id/status",
  DonationRequestController.updateDonationRequestStatus
);
router.patch("/:id", DonationRequestController.updateDonationRequest);
router.delete("/:id", DonationRequestController.deleteDonationRequest);

export const DonationRequestRoutes = router;
