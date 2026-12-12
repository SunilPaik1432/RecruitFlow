import { AppError } from '../utils/app-error.js'

export function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'The requested resource was not found.'))
}
