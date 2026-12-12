import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import morgan from 'morgan'
import { getEnvironment } from './config/env.js'
import { errorHandler } from './middleware/error-handler.js'
import { notFoundHandler } from './middleware/not-found.js'
import { authenticate } from './middleware/authenticate.js'
import activityRouter from './routes/activities.js'
import applicationRouter from './routes/applications.js'
import candidateRouter from './routes/candidates.js'
import authRouter from './routes/auth.js'
import healthRouter from './routes/health.js'
import jobRouter from './routes/jobs.js'

export function createApp({ clientOrigin = getEnvironment().clientOrigin } = {}) {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin: clientOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
  }))
  app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again later.' },
    }),
  }))
  app.use(express.json({ limit: '100kb' }))
  app.use(morgan('tiny'))

  app.use('/api/v1', healthRouter)
  app.use('/api/v1/auth', authRouter)
  app.use('/api/v1/candidates', authenticate, candidateRouter)
  app.use('/api/v1/jobs', authenticate, jobRouter)
  app.use('/api/v1/applications', authenticate, applicationRouter)
  app.use('/api/v1/activities', authenticate, activityRouter)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
