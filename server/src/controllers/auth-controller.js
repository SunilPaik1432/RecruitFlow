import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { getEnvironment } from '../config/env.js'
import User from '../models/User.js'
import { AppError } from '../utils/app-error.js'
import { CSRF_COOKIE, createCsrfToken } from '../middleware/csrf.js'
import { SESSION_COOKIE } from '../middleware/authenticate.js'

const SESSION_MAX_AGE = 15 * 60 * 1000
const COOKIE_PATH = '/api/v1'
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(randomBytes(32).toString('hex'), 12)

function cookieOptions(isProduction, httpOnly) {
  return {
    httpOnly,
    secure: isProduction,
    sameSite: 'lax',
    path: COOKIE_PATH,
  }
}

function safeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  }
}

function issueSession(user, res) {
  const config = getEnvironment()
  const token = jwt.sign({}, config.jwtSecret, {
    algorithm: 'HS256',
    subject: user._id.toString(),
    issuer: 'recruitflow',
    audience: 'recruitflow-api',
    expiresIn: '15m',
  })

  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(config.isProduction, true),
    maxAge: SESSION_MAX_AGE,
  })

  return safeUser(user)
}

export function getCsrfToken(req, res) {
  const config = getEnvironment()
  const token = createCsrfToken(config.csrfSecret)

  res.set('Cache-Control', 'no-store')
  res.cookie(CSRF_COOKIE, token, {
    ...cookieOptions(config.isProduction, false),
    maxAge: SESSION_MAX_AGE,
  })
  return res.json({ data: { csrfToken: token } })
}

export async function register(req, res) {
  const { name, email, password } = req.body
  const passwordHash = await bcrypt.hash(password, 12)
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase(),
    passwordHash,
  })

  return res.status(201).json({ data: issueSession(user, res) })
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email.toLowerCase() })
    .select('+passwordHash')
  const passwordHash = user?.passwordHash ?? DUMMY_PASSWORD_HASH
  const validPassword = await bcrypt.compare(req.body.password, passwordHash)

  if (!user || !validPassword) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }

  return res.json({ data: issueSession(user, res) })
}

export async function logout(req, res) {
  const config = getEnvironment()
  const options = cookieOptions(config.isProduction, true)
  res.clearCookie(SESSION_COOKIE, options)
  res.clearCookie(CSRF_COOKIE, cookieOptions(config.isProduction, false))
  return res.status(204).end()
}

export async function getProfile(req, res) {
  const user = await User.findById(req.auth.userId)
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'The user session is no longer valid.')
  }

  return res.json({ data: safeUser(user) })
}
