import { Router } from 'express'
import { body, param, query } from 'express-validator'
import {
  createCandidate,
  deleteCandidate,
  getCandidate,
  listCandidates,
  updateCandidate,
  validateCandidateRequest,
} from '../controllers/candidate-controller.js'
import { requireCsrf } from '../middleware/csrf.js'

const router = Router()
const skills = (field) => [
  body(field).optional().isArray({ max: 40 }),
  body(`${field}.*`).isString().trim().notEmpty().isLength({ max: 50 }),
]
const candidateInput = (required) => [
  body('firstName').if((value, { req }) => required || req.body?.firstName !== undefined)
    .isString().trim().notEmpty().isLength({ max: 80 }),
  body('lastName').if((value, { req }) => required || req.body?.lastName !== undefined)
    .isString().trim().notEmpty().isLength({ max: 80 }),
  body('email').if((value, { req }) => required || req.body?.email !== undefined)
    .isEmail().normalizeEmail(),
  body('phone').optional().isString().trim().isLength({ max: 32 }),
  ...skills('skills'),
  body('experienceYears').optional().isFloat({ min: 0, max: 80 }).toFloat(),
  body('location').optional().isString().trim().isLength({ max: 100 }),
  body('notes').optional().isString().isLength({ max: 3000 }),
]

router.get(
  '/',
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('sort').optional().isString(),
  query('q').optional().isString().isLength({ max: 100 }),
  query('skill').optional().isString().isLength({ max: 50 }),
  validateCandidateRequest,
  listCandidates,
)
router.post('/', requireCsrf, ...candidateInput(true), validateCandidateRequest, createCandidate)
router.get(
  '/:candidateId',
  param('candidateId').isMongoId(),
  validateCandidateRequest,
  getCandidate,
)
router.patch(
  '/:candidateId',
  requireCsrf,
  param('candidateId').isMongoId(),
  ...candidateInput(false),
  validateCandidateRequest,
  updateCandidate,
)
router.delete(
  '/:candidateId',
  requireCsrf,
  param('candidateId').isMongoId(),
  validateCandidateRequest,
  deleteCandidate,
)

export default router
