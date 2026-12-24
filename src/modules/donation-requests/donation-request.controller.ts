import type { NextFunction, Request, Response } from "express";
import { getActiveUser } from "../../middleware/auth.js";
import { createHttpError } from "../../utils/http-error.js";
import {
  isDonationRequestStatus,
  isDonationRequestStatusFilter,
  type DonationRequestStatusFilter,
} from "./donation-request.interface.js";
import { parsePaginationQuery } from "../../utils/pagination.js";
import {
  DonationRequestService,
  parseDonationRequestFields,
} from "./donation-request.service.js";

const createDonationRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = getActiveUser(req);

    const allowedRoles = ["donor", "volunteer", "admin"] as const;
    if (!allowedRoles.includes(user.role)) {
      throw createHttpError(
        403,
        "Only active donors, volunteers, and admins can create donation requests."
      );
    }

    const fields = parseDonationRequestFields(req.body);
    const request = await DonationRequestService.createDonationRequestInDB({
      requesterId: user.id,
      requesterName: user.name,
      requesterEmail: user.email,
      fields,
    });

    res.status(201).json({
      success: true,
      message: "Donation request created successfully",
      data: request,
    });
  } catch (error) {
    next(error);
  }
};

const PUBLIC_DONATION_REQUESTS_PAGE_SIZE = 12;

const getPublicDonationRequests = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { page } = parsePaginationQuery({
      page: req.query.page,
      limit: req.query.limit,
      pageSize: req.query.pageSize,
    });

    const data = await DonationRequestService.listDonationRequestsFromDB({
      status: "pending",
      page,
      pageSize: PUBLIC_DONATION_REQUESTS_PAGE_SIZE,
    });

    const requests = data.requests.map((request) => ({
      id: request.id,
      requesterId: request.requesterId,
      recipientName: request.recipientName,
      recipientDistrict: request.recipientDistrict,
      recipientUpazila: request.recipientUpazila,
      bloodGroup: request.bloodGroup,
      donationDate: request.donationDate,
      donationTime: request.donationTime,
      status: request.status,
    }));

    res.status(200).json({
      success: true,
      message: "Public donation requests retrieved successfully",
      requests,
      pagination: data.pagination,
      data: { requests, pagination: data.pagination },
    });
  } catch (error) {
    next(error);
  }
};

const getAllDonationRequests = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = getActiveUser(req);

    const statusQuery = req.query.status;
    let status: unknown = "all";
    if (typeof statusQuery === "string") {
      status = statusQuery === "" ? "all" : statusQuery;
    } else if (statusQuery !== undefined) {
      status = statusQuery;
    }

    if (!isDonationRequestStatusFilter(status)) {
      throw createHttpError(400, "Invalid status filter.");
    }

    const { page } = parsePaginationQuery({
      page: req.query.page,
      limit: req.query.limit,
      pageSize: req.query.pageSize,
    });

    const listOptions: {
      requesterId?: string;
      status: DonationRequestStatusFilter;
      page: number;
    } = {
      status: status as DonationRequestStatusFilter,
      page,
    };
    if (user.role === "donor") {
      listOptions.requesterId = user.id;
    }

    const data = await DonationRequestService.listDonationRequestsFromDB(
      listOptions
    );

    res.status(200).json({
      success: true,
      message: "Donation requests retrieved successfully",
      data,
      pagination: data.pagination,
    });
  } catch (error) {
    next(error);
  }
};

const getDonationRequestById = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = getActiveUser(req);
    const id = req.params.id as string;

    const request =
      user.role === "donor"
        ? await DonationRequestService.getDonationRequestByIdFromDB(
            id,
            user.id
          )
        : await DonationRequestService.getDonationRequestByIdFromDB(id);

    if (!request) {
      throw createHttpError(404, "Donation request not found.");
    }

    res.status(200).json({
      success: true,
      message: "Donation request retrieved successfully",
      data: request,
    });
  } catch (error) {
    next(error);
  }
};

const updateDonationRequestStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = getActiveUser(req);
    const id = req.params.id as string;

    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      throw createHttpError(400, "Invalid request body.");
    }

    const nextStatus = (req.body as Record<string, unknown>).status;

    const claimDonationRequest = async () => {
      const existing =
        await DonationRequestService.getDonationRequestByIdFromDB(id);

      if (!existing) {
        throw createHttpError(404, "Donation request not found.");
      }
      if (existing.requesterId === user.id) {
        throw createHttpError(403, "You cannot donate to your own request.");
      }
      if (existing.status !== "pending") {
        throw createHttpError(
          409,
          "Only pending requests can be accepted for donation."
        );
      }

      const result = await DonationRequestService.setDonationRequestStatusInDB(
        id,
        "inprogress",
        {
          excludeRequesterId: user.id,
          onlyFromStatus: "pending",
          donorName: user.name,
          donorEmail: user.email,
        }
      );

      if (result.outcome === "not_found") {
        throw createHttpError(404, "Donation request not found.");
      }
      if (result.outcome === "invalid_state") {
        throw createHttpError(
          409,
          "Only pending requests can be accepted for donation."
        );
      }

      return result.request;
    };

    if (user.role === "donor") {
      if (nextStatus === "inprogress") {
        const request = await claimDonationRequest();
        res.status(200).json({
          success: true,
          message: "Donation request status updated successfully",
          data: request,
        });
        return;
      }

      if (nextStatus !== "done" && nextStatus !== "canceled") {
        throw createHttpError(
          400,
          "A request can only be marked inprogress, done, or canceled."
        );
      }

      const result = await DonationRequestService.setDonationRequestStatusInDB(
        id,
        nextStatus,
        {
          requesterId: user.id,
          onlyFromStatus: "inprogress",
        }
      );

      if (result.outcome === "not_found") {
        throw createHttpError(404, "Donation request not found.");
      }
      if (result.outcome === "invalid_state") {
        throw createHttpError(
          409,
          "Only in-progress requests can be marked done or canceled."
        );
      }

      res.status(200).json({
        success: true,
        message: "Donation request status updated successfully",
        data: result.request,
      });
      return;
    }

    if (!isDonationRequestStatus(nextStatus)) {
      throw createHttpError(400, "Please choose a valid donation status.");
    }

    if (nextStatus === "inprogress") {
      const request = await claimDonationRequest();
      res.status(200).json({
        success: true,
        message: "Donation request status updated successfully",
        data: request,
      });
      return;
    }

    const result = await DonationRequestService.setDonationRequestStatusInDB(
      id,
      nextStatus
    );

    if (result.outcome === "not_found") {
      throw createHttpError(404, "Donation request not found.");
    }
    if (result.outcome === "invalid_state") {
      throw createHttpError(
        409,
        "This donation request couldn't be updated."
      );
    }

    res.status(200).json({
      success: true,
      message: "Donation request status updated successfully",
      data: result.request,
    });
  } catch (error) {
    next(error);
  }
};

const updateDonationRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = getActiveUser(req);
    const id = req.params.id as string;

    if (user.role === "volunteer") {
      throw createHttpError(403, "Volunteers can only update donation status.");
    }

    const fields = parseDonationRequestFields(req.body);

    const updated =
      user.role === "donor"
        ? await DonationRequestService.updateDonationRequestFieldsInDB(
            id,
            fields,
            user.id
          )
        : await DonationRequestService.updateDonationRequestFieldsInDB(
            id,
            fields
          );

    if (!updated) {
      throw createHttpError(404, "Donation request not found.");
    }

    res.status(200).json({
      success: true,
      message: "Donation request updated successfully",
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

const deleteDonationRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const user = getActiveUser(req);
    const id = req.params.id as string;

    if (user.role === "volunteer") {
      throw createHttpError(
        403,
        "Volunteers cannot delete donation requests."
      );
    }

    const deleted =
      user.role === "admin"
        ? await DonationRequestService.deleteDonationRequestFromDB(id)
        : await DonationRequestService.deleteDonationRequestFromDB(id, user.id);

    if (!deleted) {
      throw createHttpError(404, "Donation request not found.");
    }

    res.status(200).json({
      success: true,
      message: "Donation request deleted successfully",
      data: { id },
    });
  } catch (error) {
    next(error);
  }
};

export const DonationRequestController = {
  createDonationRequest,
  getPublicDonationRequests,
  getAllDonationRequests,
  getDonationRequestById,
  updateDonationRequestStatus,
  updateDonationRequest,
  deleteDonationRequest,
};
