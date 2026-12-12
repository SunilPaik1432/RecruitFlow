import { AppError } from './app-error.js'

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function getListOptions(query, allowedSort, defaultSort = '-updatedAt') {
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 20 : Number(query.limit)
  const rawSearch = query.q === undefined ? '' : query.q
  const rawSort = query.sort === undefined ? defaultSort : query.sort

  if (!Number.isInteger(page) || page < 1 || page > 10000) {
    throw new AppError(400, 'INVALID_PAGINATION', 'page must be a positive integer.')
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, 'INVALID_PAGINATION', 'limit must be an integer between 1 and 100.')
  }
  if (typeof rawSearch !== 'string' || rawSearch.length > 100) {
    throw new AppError(400, 'INVALID_SEARCH', 'q must be a string of at most 100 characters.')
  }
  if (typeof rawSort !== 'string') {
    throw new AppError(400, 'INVALID_SORT', 'sort must be a supported field name.')
  }

  const descending = rawSort.startsWith('-')
  const sortField = descending ? rawSort.slice(1) : rawSort
  if (!allowedSort.includes(sortField)) {
    throw new AppError(400, 'INVALID_SORT', 'sort must be a supported field name.')
  }

  const direction = descending ? -1 : 1
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sort: { [sortField]: direction, _id: direction },
    search: rawSearch.trim() ? new RegExp(escapeRegex(rawSearch.trim()), 'i') : null,
  }
}

export function paginationResult(page, limit, total) {
  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  }
}
