import type { PaginationMeta } from '@localbook/shared';

export function parsePagination(query: Record<string, unknown>, maxLimit = 50) {
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit ?? 12) || 12));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
