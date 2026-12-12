import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { body, validationResult } from 'express-validator'
import { getProfile, getCsrfToken, login, logout, register } from '../controllers/auth-controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { requireCsrf } from '../middleware/csrf.js'
import { AppError } from '../utils/app-error.js'

const router = Router()
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' },
  }),
})

const validateRequest = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    const details = errors.array().map(({ location, msg, path }) => ({
      location,
      field: path,
      message: msg,
    }))
    return next(new AppError(400, 'VALIDATION_ERROR', 'The request contains invalid values.', details))
  }
  return next()
}

router.get('/csrf', getCsrfToken)

router.post(
  '/register',
  authRateLimit,
  requireCsrf,
  body('name').isString().trim().notEmpty().isLength({ max: 100 }),
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 12, max: 128 })
    .custom((value) => typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('password must be at most 72 UTF-8 bytes.'),
  validateRequest,
  register,
)

router.post(
  '/login',
  authRateLimit,
  requireCsrf,
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 12, max: 128 })
    .custom((value) => typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('password must be at most 72 UTF-8 bytes.'),
  validateRequest,
  login,
)

router.post('/logout', requireCsrf, logout)
router.get('/me', authenticate, getProfile)

export default router
