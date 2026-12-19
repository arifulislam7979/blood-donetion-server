import type { NextFunction, Request, Response } from "express";
import { requireActiveUser } from "../../middleware/auth.js";
import { createHttpError } from "../../utils/http-error.js";
import { parsePaginationQuery } from "../../utils/pagination.js";
import { FundingService } from "./funding.service.js";

function parseBody(req: Request): Record<string, unknown> {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw createHttpError(400, "Invalid request body.");
  }
  return req.body as Record<string, unknown>;
}

const createCheckoutSession = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await requireActiveUser(req);
    const body = parseBody(req);
    const url = await FundingService.createCheckoutSession(user, body.amount);

    res.status(200).json({
      success: true,
      message: "Checkout session created successfully",
      url,
      data: { url },
    });
  } catch (error) {
    next(error);
  }
};

const confirmFunding = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = await requireActiveUser(req);
    const body = parseBody(req);
    const funding = await FundingService.confirmFunding(user, body.sessionId);

    res.status(200).json({
      success: true,
      message: "Funding confirmed successfully",
      data: funding,
      funding,
    });
  } catch (error) {
    next(error);
  }
};

const getAllFundings = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await requireActiveUser(req);
    const { page } = parsePaginationQuery({
      page: req.query.page,
      limit: req.query.limit,
      pageSize: req.query.pageSize,
    });
    const { fundings, totalAmount, pagination } =
      await FundingService.listPaidFundings({ page });

    res.status(200).json({
      success: true,
      message: "Fundings retrieved successfully",
      data: fundings,
      fundings,
      totalAmount,
      pagination,
    });
  } catch (error) {
    next(error);
  }
};

export const FundingController = {
  createCheckoutSession,
  confirmFunding,
  getAllFundings,
};
