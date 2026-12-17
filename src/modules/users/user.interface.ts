export type UserRole = "donor" | "volunteer" | "admin";
export type UserStatus = "active" | "blocked";
export type BloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-";

export interface IUser {
  name: string;
  email: string;
  password: string;
  avatar?: string;
  bloodGroup: BloodGroup;
  districtId: number;
  upazilaId: number;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  lastDonationDate?: Date | null;
  isAvailable: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}