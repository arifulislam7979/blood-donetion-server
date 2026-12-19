import { createHttpError } from "./http-error.js";

export const DEFAULT_PAGE = 1;
export const PAGE_SIZE = 10;
export const DEFAULT_PAGE_SIZE = PAGE_SIZE;
export const MAX_PAGE_SIZE = 50;

export type PaginationMeta = {
  page: number;
  limit: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function parseWholeNumber(value: string): number {
  return /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

export function parsePaginationQuery(query: {
  page?: unknown;
  limit?: unknown;
  pageSize?: unknown;
}): { page: number; limit: number; pageSize: number } {
  const rawPage = query.page;

  if (rawPage !== undefined && typeof rawPage !== "string") {
    throw createHttpError(400, "Page must be a positive whole number.");
  }

  const page =
    rawPage === undefined || rawPage === ""
      ? DEFAULT_PAGE
      : parseWholeNumber(rawPage);
  if (!Number.isInteger(page) || page < 1) {
    throw createHttpError(400, "Page must be a positive whole number.");
  }

  return { page, limit: PAGE_SIZE, pageSize: PAGE_SIZE };
}

export function buildPaginationMeta(
  page: number,
  total: number
): PaginationMeta {
  return {
    page,
    limit: PAGE_SIZE,
    pageSize: PAGE_SIZE,
    total,
    totalPages: total > 0 ? Math.ceil(total / PAGE_SIZE) : 0,
  };
}
