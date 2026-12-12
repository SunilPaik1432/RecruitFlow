import mongoose from 'mongoose'
import { AppError } from '../utils/app-error.js'

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  let status = error instanceof AppError ? error.status : 500
  let code = error instanceof AppError ? error.code : 'INTERNAL_ERROR'
  let message = error instanceof AppError ? error.message : 'An unexpected error occurred.'
  let details = error instanceof AppError ? error.details : undefined

  if (error instanceof mongoose.Error.ValidationError) {
    status = 400
    code = 'VALIDATION_ERROR'
    message = 'The request contains invalid values.'
    details = Object.values(error.errors).map(({ path, message: reason }) => ({
      field: path,
      message: reason,
    }))
  } else if (error instanceof mongoose.Error.CastError) {
    status = 400
    code = 'INVALID_ID'
    message = 'A resource identifier is invalid.'
  } else if (error?.code === 11000) {
    status = 409
    code = 'DUPLICATE_RESOURCE'
    message = 'A resource with these values already exists.'
  } else if (error?.type === 'entity.parse.failed') {
    status = 400
    code = 'INVALID_JSON'
    message = 'The request body must contain valid JSON.'
  } else if (error?.type === 'entity.too.large') {
    status = 413
    code = 'BODY_TOO_LARGE'
    message = 'The request body exceeds the allowed size.'
  }

  if (status >= 500) {
    console.error(error)
  }

  return res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  })
}
