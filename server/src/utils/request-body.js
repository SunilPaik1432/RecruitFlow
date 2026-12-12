import { AppError } from './app-error.js'

export function pickAllowedBody(body, allowedFields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'INVALID_BODY', 'The request body must be a JSON object.')
  }

  const unexpected = Object.keys(body).filter((key) => !allowedFields.includes(key))
  if (unexpected.length) {
    throw new AppError(400, 'UNKNOWN_FIELDS', 'The request contains unsupported fields.', unexpected)
  }

  return Object.fromEntries(
    Object.entries(body).filter(([key]) => allowedFields.includes(key)),
  )
}
