export const USER_ROLES = ["donor", "volunteer", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "blocked"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ACCOUNT_STATUS_FILTERS = ["all", ...USER_STATUSES] as const;
export type AccountStatusFilter = (typeof ACCOUNT_STATUS_FILTERS)[number];

export const ADMIN_USER_ACTIONS = [
  "block",
  "unblock",
  "make-volunteer",
  "make-admin",
] as const;
export type AdminUserAction = (typeof ADMIN_USER_ACTIONS)[number];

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

export interface IUser {
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  avatar?: string;
  bloodGroup?: BloodGroup | "";
  district?: string;
  upazila?: string;
  role: UserRole;
  status: UserStatus;
  // Legacy optional fields kept for older Express user routes.
  password?: string;
  districtId?: number;
  upazilaId?: number;
  phone?: string;
  lastDonationDate?: Date | null;
  isAvailable?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  avatar: string | null;
  bloodGroup: string | null;
  district: string | null;
  upazila: string | null;
  role: UserRole;
  status: UserStatus;
};

export type PublicDonor = {
  id: string;
  name: string;
  avatar: string | null;
  image: string | null;
  bloodGroup: string;
  district: string | null;
  upazila: string | null;
};

export type DonorContact = {
  id: string;
  name: string;
  email: string;
};

export function isBloodGroup(value: unknown): value is BloodGroup {
  return (
    typeof value === "string" &&
    (BLOOD_GROUPS as readonly string[]).includes(value)
  );
}

export function isAccountStatusFilter(
  value: unknown
): value is AccountStatusFilter {
  return (
    typeof value === "string" &&
    (ACCOUNT_STATUS_FILTERS as readonly string[]).includes(value)
  );
}

export function isAdminUserAction(value: unknown): value is AdminUserAction {
  return (
    typeof value === "string" &&
    (ADMIN_USER_ACTIONS as readonly string[]).includes(value)
  );
}
