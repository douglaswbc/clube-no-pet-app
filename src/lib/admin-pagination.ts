const pageSize = 25;

export function adminPagination(total: number, requested: string | null) {
  const requestedPage = Number(requested || 1);
  const totalPages = Math.ceil(total / pageSize);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, Math.max(1, totalPages))
    : 1;

  return { total, page, pageSize, totalPages };
}

export type AdminPagination = ReturnType<typeof adminPagination>;
