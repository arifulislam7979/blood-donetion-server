import { Router } from "express";
import { UserRoutes } from "../modules/users/user.route.js";
import { DonationRequestRoutes } from "../modules/donation-requests/donation-request.routes.js";
import { FundingRoutes } from "../modules/fundings/funding.routes.js";


export const router = Router()

router.use('/users', UserRoutes)
router.use('/donation-requests', DonationRequestRoutes)
router.use('/fundings', FundingRoutes)