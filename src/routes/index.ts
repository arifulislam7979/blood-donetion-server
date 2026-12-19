import { Router } from "express";
import { UserRoutes } from "../modules/users/user.route.js";
import { DonationRequestRoutes } from "../modules/donation-requests/donation-request.routes.js";


export const router = Router()

router.use('/users', UserRoutes)
router.use('/donation-requests', DonationRequestRoutes)