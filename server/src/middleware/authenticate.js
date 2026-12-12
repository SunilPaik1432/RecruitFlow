import jwt from 'jsonwebtoken'
import { getEnvironment } from '../config/env.js'
import { AppError } from '../utils/app-error.js'
import { getCookie } from '../utils/cookies.js'

export const SESSION_COOKIE = 'recruitflow_session'

export function authenticate(req, res, next) {
  const token = getCookie(req, SESSION_COOKIE)
  if (!token) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'))
  }

  try {
    const config = getEnvironment()
    const claims = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'recruitflow',
      audience: 'recruitflow-api',
    })

    if (typeof claims.sub !== 'string') {
      throw new Error('Invalid token subject.')
    }

    req.auth = { userId: claims.sub }
    return next()
  } catch {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is invalid or expired.'))
  }
}
