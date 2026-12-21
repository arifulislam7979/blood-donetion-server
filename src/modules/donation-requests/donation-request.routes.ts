import { Router } from "express";
import { DonationRequestController } from "./donation-request.controller.js";
import { requireActiveUser, verifyJWT } from "../../middleware/auth.js";

const router = Router();

// Public: pending donation requests listing (no JWT required).
router.get("/public", DonationRequestController.getPublicDonationRequests);

// Private routes.
router.use(verifyJWT, requireActiveUser);

router.post("/", DonationRequestController.createDonationRequest);
router.get("/", DonationRequestController.getAllDonationRequests);
router.get("/:id", DonationRequestController.getDonationRequestById);
router.patch(
  "/:id/status",
  DonationRequestController.updateDonationRequestStatus
);
router.patch("/:id", DonationRequestController.updateDonationRequest);
router.delete("/:id", DonationRequestController.deleteDonationRequest);

export const DonationRequestRoutes = router;
