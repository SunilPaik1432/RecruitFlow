import { validationResult } from 'express-validator'
import Application from '../models/Application.js'
import Candidate from '../models/Candidate.js'
import { recordActivity } from '../services/activity-service.js'
import { AppError } from '../utils/app-error.js'
import { getListOptions, paginationResult } from '../utils/list-options.js'
import { pickAllowedBody } from '../utils/request-body.js'

const candidateFields = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'skills',
  'experienceYears',
  'location',
  'notes',
]
const candidateSort = ['firstName', 'lastName', 'email', 'experienceYears', 'createdAt', 'updatedAt']
const validateRequest = (req, res, next) => {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()
  return next(new AppError(400, 'VALIDATION_ERROR', 'The request contains invalid values.', errors.array().map(({ location, msg, path }) => ({
    location,
    field: path,
    message: msg,
  }))))
}

export async function listCandidates(req, res) {
  const options = getListOptions(req.query, candidateSort)
  const filter = { ownerId: req.auth.userId }
  if (options.search) {
    filter.$or = [
      { firstName: options.search },
      { lastName: options.search },
      { email: options.search },
      { location: options.search },
    ]
  }
  if (req.query.skill !== undefined) {
    if (typeof req.query.skill !== 'string' || req.query.skill.length > 50) {
      throw new AppError(400, 'INVALID_SKILL_FILTER', 'skill must be a string of at most 50 characters.')
    }
    if (req.query.skill.trim()) {
      filter.skills = new RegExp(req.query.skill.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    }
  }

  const [data, total] = await Promise.all([
    Candidate.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Candidate.countDocuments(filter),
  ])
  return res.json({ data, pagination: paginationResult(options.page, options.limit, total) })
}

export async function createCandidate(req, res) {
  const input = pickAllowedBody(req.body, candidateFields)
  const candidate = await Candidate.create({ ...input, ownerId: req.auth.userId })
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'candidate',
    entityId: candidate._id,
    type: 'candidate.created',
    summary: 'Candidate created',
  })
  return res.status(201).json({ data: candidate })
}

export async function getCandidate(req, res) {
  const candidate = await Candidate.findOne({
    _id: req.params.candidateId,
    ownerId: req.auth.userId,
  }).lean()
  if (!candidate) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  const applications = await Application.find({
    ownerId: req.auth.userId,
    candidateId: candidate._id,
    archivedAt: null,
  })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(20)
    .lean()
  return res.json({ data: { candidate, applications } })
}

export async function updateCandidate(req, res) {
  const input = pickAllowedBody(req.body, candidateFields)
  if (!Object.keys(input).length) {
    throw new AppError(400, 'EMPTY_UPDATE', 'Provide at least one candidate field to update.')
  }

  const candidate = await Candidate.findOneAndUpdate(
    { _id: req.params.candidateId, ownerId: req.auth.userId },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  )
  if (!candidate) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'candidate',
    entityId: candidate._id,
    type: 'candidate.updated',
    summary: 'Candidate updated',
  })
  return res.json({ data: candidate })
}

export async function deleteCandidate(req, res) {
  const candidate = await Candidate.findOne({
    _id: req.params.candidateId,
    ownerId: req.auth.userId,
  })
  if (!candidate) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  if (await Application.exists({ ownerId: req.auth.userId, candidateId: candidate._id })) {
    throw new AppError(409, 'RESOURCE_IN_USE', 'A candidate with applications cannot be deleted.')
  }

  await Candidate.deleteOne({ _id: candidate._id, ownerId: req.auth.userId })
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'candidate',
    entityId: candidate._id,
    type: 'candidate.deleted',
    summary: 'Candidate deleted',
  })
  return res.status(204).end()
}

export { validateRequest as validateCandidateRequest }
