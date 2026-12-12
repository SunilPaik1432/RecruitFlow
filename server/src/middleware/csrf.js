import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { getEnvironment } from '../config/env.js'
import { AppError } from '../utils/app-error.js'
import { getCookie } from '../utils/cookies.js'

export const CSRF_COOKIE = 'recruitflow_csrf'

export function createCsrfToken(secret) {
  const nonce = randomBytes(32).toString('hex')
  const signature = createHmac('sha256', secret).update(nonce).digest('hex')
  return `${nonce}.${signature}`
}

export function isValidCsrfToken(token, secret) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/i.test(token)) {
    return false
  }

  const [nonce, signature] = token.split('.')
  const expected = createHmac('sha256', secret).update(nonce).digest()
  const actual = Buffer.from(signature, 'hex')

  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export function requireCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next()
  }

  const config = getEnvironment()
  const cookieToken = getCookie(req, CSRF_COOKIE)
  const headerToken = req.get('X-CSRF-Token')
  const origin = req.get('Origin')

  if (origin && origin !== config.clientOrigin) {
    return next(new AppError(403, 'CSRF_REJECTED', 'The request origin is not allowed.'))
  }
  if (
    !cookieToken
    || !headerToken
    || cookieToken.length !== headerToken.length
    || !timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
    || !isValidCsrfToken(headerToken, config.csrfSecret)
  ) {
    return next(new AppError(403, 'CSRF_REJECTED', 'A valid CSRF token is required.'))
  }

  return next()
}
