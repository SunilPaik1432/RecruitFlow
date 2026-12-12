import { Router } from 'express'
import { body, param, query } from 'express-validator'
import {
  archiveApplication,
  changeApplicationStage,
  createApplication,
  getApplication,
  listApplications,
  validateApplicationRequest,
} from '../controllers/application-controller.js'
import { getApplicationMatch, validateMatchRequest } from '../controllers/matching-controller.js'
import { requireCsrf } from '../middleware/csrf.js'
import { APPLICATION_STAGES } from '../models/Application.js'

const router = Router()

router.get(
  '/',
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sort').optional().isString(),
  query('q').optional().isString().isLength({ max: 100 }),
  query('stage').optional().isIn(APPLICATION_STAGES),
  query('candidateId').optional().isMongoId(),
  query('jobId').optional().isMongoId(),
  validateApplicationRequest,
  listApplications,
)
router.post(
  '/',
  requireCsrf,
  body('candidateId').isMongoId(),
  body('jobId').isMongoId(),
  body('source').optional().isString().trim().isLength({ max: 100 }),
  validateApplicationRequest,
  createApplication,
)
router.get(
  '/:applicationId/match',
  param('applicationId').isMongoId(),
  validateMatchRequest,
  getApplicationMatch,
)
router.get(
  '/:applicationId',
  param('applicationId').isMongoId(),
  validateApplicationRequest,
  getApplication,
)
router.patch(
  '/:applicationId/stage',
  requireCsrf,
  param('applicationId').isMongoId(),
  body('stage').isIn(APPLICATION_STAGES),
  validateApplicationRequest,
  changeApplicationStage,
)
router.delete(
  '/:applicationId',
  requireCsrf,
  param('applicationId').isMongoId(),
  validateApplicationRequest,
  archiveApplication,
)

export default router
