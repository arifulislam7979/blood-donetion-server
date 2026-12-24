import {
  Types,
  type HydratedDocument,
  type QueryFilter,
} from "mongoose";
import { createHttpError } from "../../utils/http-error.js";
import {
  buildPaginationMeta,
  PAGE_SIZE,
  type PaginationMeta,
} from "../../utils/pagination.js";
import {
  isBloodGroup,
  isDonationRequestStatus,
  type BloodGroup,
  type DonationRequestEditableFields,
  type DonationRequestStatus,
  type DonationRequestStatusFilter,
  type IDonationRequest,
} from "./donation-request.interface.js";
import { DonationRequest } from "./donation-request.model.js";

export {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  parsePaginationQuery,
  type PaginationMeta,
} from "../../utils/pagination.js";

export type DonationRequestDto = {
  id: string;
  requesterId: string;
  requesterName: string | null;
  requesterEmail: string | null;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  donationDate: string;
  donationTime: string;
  bloodGroup: BloodGroup;
  requestMessage: string;
  status: DonationRequestStatus;
  donorName: string | null;
  donorEmail: string | null;
  createdAt: string;
  updatedAt: string;
};

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function isValidTimeString(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function toIsoString(value: Date | undefined): string {
  return value instanceof Date ? value.toISOString() : new Date(0).toISOString();
}

function toDateOnlyString(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string") return value.slice(0, 10);
  return "";
}

function toNullableString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function serializeDonationRequest(
  doc: HydratedDocument<IDonationRequest>
): DonationRequestDto {
  const plain = doc.toObject();

  return {
    id: String(doc._id),
    requesterId: plain.requesterId,
    requesterName: toNullableString(plain.requesterName),
    requesterEmail: toNullableString(plain.requesterEmail),
    recipientName: plain.recipientName,
    recipientDistrict: plain.recipientDistrict,
    recipientUpazila: plain.recipientUpazila,
    hospitalName: plain.hospitalName,
    fullAddress: plain.fullAddress,
    donationDate: toDateOnlyString(plain.donationDate),
    donationTime: plain.donationTime,
    bloodGroup: isBloodGroup(plain.bloodGroup) ? plain.bloodGroup : "O+",
    requestMessage: plain.requestMessage,
    status: isDonationRequestStatus(plain.status) ? plain.status : "pending",
    donorName: toNullableString(plain.donorName),
    donorEmail: toNullableString(plain.donorEmail),
    createdAt: toIsoString(plain.createdAt),
    updatedAt: toIsoString(plain.updatedAt),
  };
}

function toObjectId(id: string): Types.ObjectId | null {
  return /^[0-9a-fA-F]{24}$/.test(id) ? new Types.ObjectId(id) : null;
}

export function parseDonationRequestFields(
  payload: unknown
): DonationRequestEditableFields {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createHttpError(400, "Invalid request body.");
  }

  const body = payload as Record<string, unknown>;

  const recipientName = readText(body.recipientName);
  const recipientDistrict = readText(body.recipientDistrict);
  const recipientUpazila = readText(body.recipientUpazila);
  const hospitalName = readText(body.hospitalName);
  const fullAddress = readText(body.fullAddress);
  const donationDate = readText(body.donationDate);
  const donationTime = readText(body.donationTime);
  const requestMessage = readText(body.requestMessage);
  const bloodGroup = body.bloodGroup;

  if (recipientName.length < 2) {
    throw createHttpError(
      400,
      "Recipient name must be at least 2 characters."
    );
  }
  if (recipientName.length > 100) {
    throw createHttpError(
      400,
      "Recipient name must be 100 characters or fewer."
    );
  }
  if (!recipientDistrict) {
    throw createHttpError(400, "Recipient district is required.");
  }
  if (recipientDistrict.length > 100) {
    throw createHttpError(
      400,
      "Recipient district must be 100 characters or fewer."
    );
  }
  if (!recipientUpazila) {
    throw createHttpError(400, "Recipient upazila is required.");
  }
  if (recipientUpazila.length > 100) {
    throw createHttpError(
      400,
      "Recipient upazila must be 100 characters or fewer."
    );
  }
  if (hospitalName.length < 2) {
    throw createHttpError(400, "Hospital name must be at least 2 characters.");
  }
  if (hospitalName.length > 150) {
    throw createHttpError(
      400,
      "Hospital name must be 150 characters or fewer."
    );
  }
  if (fullAddress.length < 5) {
    throw createHttpError(
      400,
      "Please enter the full address (at least 5 characters)."
    );
  }
  if (fullAddress.length > 300) {
    throw createHttpError(400, "Full address must be 300 characters or fewer.");
  }
  if (!isValidDateString(donationDate)) {
    throw createHttpError(400, "Please choose a valid donation date.");
  }
  if (!isValidTimeString(donationTime)) {
    throw createHttpError(400, "Please choose a valid donation time.");
  }
  if (!isBloodGroup(bloodGroup)) {
    throw createHttpError(400, "Please choose a valid blood group.");
  }
  if (requestMessage.length < 5) {
    throw createHttpError(
      400,
      "Please add a short request message (at least 5 characters)."
    );
  }
  if (requestMessage.length > 500) {
    throw createHttpError(
      400,
      "Request message must be 500 characters or fewer."
    );
  }

  return {
    recipientName,
    recipientDistrict,
    recipientUpazila,
    hospitalName,
    fullAddress,
    donationDate,
    donationTime,
    bloodGroup,
    requestMessage,
  };
}

const createDonationRequestInDB = async (input: {
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  fields: DonationRequestEditableFields;
}): Promise<DonationRequestDto> => {
  const request = await DonationRequest.create({
    requesterId: input.requesterId,
    requesterName: input.requesterName,
    requesterEmail: input.requesterEmail,
    ...input.fields,
    status: "pending",
    donorName: null,
    donorEmail: null,
  });

  return serializeDonationRequest(request);
};

const listDonationRequestsFromDB = async (options: {
  requesterId?: string;
  status: DonationRequestStatusFilter;
  page: number;
  pageSize?: number;
}): Promise<{
  requests: DonationRequestDto[];
  pagination: PaginationMeta;
}> => {
  const pageSize = options.pageSize ?? PAGE_SIZE;
  const filter: QueryFilter<IDonationRequest> = {};

  if (options.requesterId !== undefined) {
    filter.requesterId = options.requesterId;
  }
  if (options.status !== "all") {
    filter.status = options.status;
  }

  const [total, docs] = await Promise.all([
    DonationRequest.countDocuments(filter),
    DonationRequest.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((options.page - 1) * pageSize)
      .limit(pageSize),
  ]);

  return {
    requests: docs.map(serializeDonationRequest),
    pagination:
      pageSize === PAGE_SIZE
        ? buildPaginationMeta(options.page, total)
        : {
            page: options.page,
            limit: pageSize,
            pageSize,
            total,
            totalPages: total > 0 ? Math.ceil(total / pageSize) : 0,
          },
  };
};

const getDonationRequestByIdFromDB = async (
  id: string,
  requesterId?: string
): Promise<DonationRequestDto | null> => {
  const objectId = toObjectId(id);
  if (!objectId) return null;

  const filter: QueryFilter<IDonationRequest> = { _id: objectId };
  if (requesterId !== undefined) {
    filter.requesterId = requesterId;
  }

  const request = await DonationRequest.findOne(filter);
  return request ? serializeDonationRequest(request) : null;
};

const updateDonationRequestFieldsInDB = async (
  id: string,
  fields: DonationRequestEditableFields,
  requesterId?: string
): Promise<DonationRequestDto | null> => {
  const objectId = toObjectId(id);
  if (!objectId) return null;

  const filter: QueryFilter<IDonationRequest> = { _id: objectId };
  if (requesterId !== undefined) {
    filter.requesterId = requesterId;
  }

  const updated = await DonationRequest.findOneAndUpdate(
    filter,
    { $set: { ...fields } },
    { new: true, runValidators: true }
  );

  return updated ? serializeDonationRequest(updated) : null;
};

export type StatusUpdateResult =
  | { outcome: "updated"; request: DonationRequestDto }
  | { outcome: "not_found" }
  | { outcome: "invalid_state" };

const setDonationRequestStatusInDB = async (
  id: string,
  nextStatus: DonationRequestStatus,
  options: {
    requesterId?: string;
    excludeRequesterId?: string;
    onlyFromStatus?: DonationRequestStatus;
    donorName?: string;
    donorEmail?: string;
  } = {}
): Promise<StatusUpdateResult> => {
  const objectId = toObjectId(id);
  if (!objectId) return { outcome: "not_found" };

  const scopeFilter: QueryFilter<IDonationRequest> = { _id: objectId };
  if (options.requesterId !== undefined) {
    scopeFilter.requesterId = options.requesterId;
  }
  if (options.excludeRequesterId !== undefined) {
    scopeFilter.requesterId = { $ne: options.excludeRequesterId };
  }

  const existing = await DonationRequest.findOne(scopeFilter);
  if (!existing) return { outcome: "not_found" };

  if (options.onlyFromStatus && existing.status !== options.onlyFromStatus) {
    return { outcome: "invalid_state" };
  }

  const updateFilter: QueryFilter<IDonationRequest> = { ...scopeFilter };
  if (options.onlyFromStatus) {
    updateFilter.status = options.onlyFromStatus;
  }

  const updates: Record<string, unknown> = { status: nextStatus };
  if (options.donorName !== undefined) {
    updates.donorName = options.donorName;
  }
  if (options.donorEmail !== undefined) {
    updates.donorEmail = options.donorEmail;
  }

  const updated = await DonationRequest.findOneAndUpdate(
    updateFilter,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!updated) {
    const stillExists = await DonationRequest.exists(scopeFilter);
    return stillExists
      ? { outcome: "invalid_state" }
      : { outcome: "not_found" };
  }

  return { outcome: "updated", request: serializeDonationRequest(updated) };
};

const deleteDonationRequestFromDB = async (
  id: string,
  requesterId?: string
): Promise<boolean> => {
  const objectId = toObjectId(id);
  if (!objectId) return false;

  const filter: QueryFilter<IDonationRequest> = { _id: objectId };
  if (requesterId !== undefined) {
    filter.requesterId = requesterId;
  }

  const result = await DonationRequest.deleteOne(filter);
  return result.deletedCount > 0;
};

export const DonationRequestService = {
  createDonationRequestInDB,
  listDonationRequestsFromDB,
  getDonationRequestByIdFromDB,
  updateDonationRequestFieldsInDB,
  setDonationRequestStatusInDB,
  deleteDonationRequestFromDB,
};
