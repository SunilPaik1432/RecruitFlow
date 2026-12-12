import { Router } from 'express'
import { body, param, query } from 'express-validator'
import {
  createJob,
  deleteJob,
  getJob,
  listJobs,
  updateJob,
  validateJobRequest,
} from '../controllers/job-controller.js'
import { listJobMatches, validateMatchRequest } from '../controllers/matching-controller.js'
import { requireCsrf } from '../middleware/csrf.js'

const router = Router()
const skills = (field) => [
  body(field).optional().isArray({ max: 40 }),
  body(`${field}.*`).isString().trim().notEmpty().isLength({ max: 50 }),
]
const jobInput = (required) => [
  body('title').if((value, { req }) => required || req.body?.title !== undefined)
    .isString().trim().notEmpty().isLength({ max: 120 }),
  body('department').optional().isString().trim().isLength({ max: 100 }),
  body('location').optional().isString().trim().isLength({ max: 100 }),
  body('description').optional().isString().isLength({ max: 5000 }),
  ...skills('requiredSkills'),
  ...skills('preferredSkills'),
  body('status').optional().isIn(['open', 'paused', 'closed']),
]

router.get(
  '/',
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sort').optional().isString(),
  query('q').optional().isString().isLength({ max: 100 }),
  query('status').optional().isIn(['open', 'paused', 'closed']),
  validateJobRequest,
  listJobs,
)
router.get(
  '/:jobId/matches',
  param('jobId').isMongoId(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sort').optional().isString(),
  query('q').optional().isString().isLength({ max: 100 }),
  validateMatchRequest,
  listJobMatches,
)
router.post('/', requireCsrf, ...jobInput(true), validateJobRequest, createJob)
router.get('/:jobId', param('jobId').isMongoId(), validateJobRequest, getJob)
router.patch(
  '/:jobId',
  requireCsrf,
  param('jobId').isMongoId(),
  ...jobInput(false),
  validateJobRequest,
  updateJob,
)
router.delete('/:jobId', requireCsrf, param('jobId').isMongoId(), validateJobRequest, deleteJob)

export default router
