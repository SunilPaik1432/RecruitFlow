import { Router } from 'express'
import { query } from 'express-validator'
import { listActivities } from '../controllers/activity-controller.js'
import { validateApplicationRequest } from '../controllers/application-controller.js'

const router = Router()

router.get(
  '/',
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sort').optional().isString(),
  query('entityType').optional().isIn(['candidate', 'job', 'application']),
  query('entityId').optional().isMongoId(),
  validateApplicationRequest,
  listActivities,
)

export default router
