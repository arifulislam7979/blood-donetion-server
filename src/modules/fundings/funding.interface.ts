export const FUNDING_CURRENCY = "usd";
export const FUNDING_STATUS_PAID = "paid";

export type FundingStatus = "paid" | "pending" | "failed";

export interface IFunding {
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: string;
  stripeSessionId: string;
  status: FundingStatus | string;
  createdAt?: Date;
}

export type FundingDto = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: string;
  stripeSessionId: string;
  status: string;
  createdAt: string;
};

import type { PaginationMeta } from "../../utils/pagination.js";

export type FundingListResult = {
  fundings: FundingDto[];
  totalAmount: number;
  pagination: PaginationMeta;
};
