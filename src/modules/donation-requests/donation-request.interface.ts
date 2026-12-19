export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const DONATION_REQUEST_STATUSES = [
  "pending",
  "inprogress",
  "done",
  "canceled",
] as const;

export type DonationRequestStatus = (typeof DONATION_REQUEST_STATUSES)[number];

export const DONATION_REQUEST_STATUS_FILTERS = [
  "all",
  ...DONATION_REQUEST_STATUSES,
] as const;

export type DonationRequestStatusFilter =
  (typeof DONATION_REQUEST_STATUS_FILTERS)[number];

export type DonationRequestEditableFields = {
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddress: string;
  donationDate: string;
  donationTime: string;
  bloodGroup: BloodGroup;
  requestMessage: string;
};

export interface IDonationRequest extends DonationRequestEditableFields {
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  status: DonationRequestStatus;
  donorName?: string | null;
  donorEmail?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export function isBloodGroup(value: unknown): value is BloodGroup {
  return (
    typeof value === "string" &&
    (BLOOD_GROUPS as readonly string[]).includes(value)
  );
}

export function isDonationRequestStatus(
  value: unknown
): value is DonationRequestStatus {
  return (
    typeof value === "string" &&
    (DONATION_REQUEST_STATUSES as readonly string[]).includes(value)
  );
}

export function isDonationRequestStatusFilter(
  value: unknown
): value is DonationRequestStatusFilter {
  return (
    typeof value === "string" &&
    (DONATION_REQUEST_STATUS_FILTERS as readonly string[]).includes(value)
  );
}
