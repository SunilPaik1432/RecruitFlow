import { validationResult } from 'express-validator'
import Application from '../models/Application.js'
import Candidate from '../models/Candidate.js'
import Job from '../models/Job.js'
import { matchSkills } from '../services/skill-matching.js'
import { AppError } from '../utils/app-error.js'
import { getListOptions, paginationResult } from '../utils/list-options.js'

const MATCH_CANDIDATE_LIMIT = 1000
const matchSort = ['createdAt', 'firstName', 'lastName']

export function validateMatchRequest(req, res, next) {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()
  const details = errors.array().map(({ location, msg, path }) => ({
    location,
    field: path,
    message: msg,
  }))
  return next(new AppError(400, 'VALIDATION_ERROR', 'The request contains invalid values.', details))
}

export async function listJobMatches(req, res) {
  const options = getListOptions(req.query, matchSort, '-createdAt')
  const job = await Job.findOne({ _id: req.params.jobId, ownerId: req.auth.userId })
    .select('_id requiredSkills')
    .lean()
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  const candidateFilter = { ownerId: req.auth.userId }
  if (options.search) {
    candidateFilter.$or = [
      { firstName: options.search },
      { lastName: options.search },
      { location: options.search },
    ]
  }

  const total = await Candidate.countDocuments(candidateFilter)
  if (total > MATCH_CANDIDATE_LIMIT) {
    throw new AppError(
      413,
      'MATCH_SET_TOO_LARGE',
      `Narrow the candidate search to ${MATCH_CANDIDATE_LIMIT} records or fewer.`,
    )
  }
  const candidates = await Candidate.find(candidateFilter)
    .select('_id firstName lastName skills experienceYears location createdAt')
    .sort(options.sort)
    .lean()

  const data = candidates
    .map((candidate) => ({
      candidate,
      match: matchSkills(job.requiredSkills, candidate.skills),
    }))
    .sort((left, right) => {
      const leftScore = left.match.score ?? -1
      const rightScore = right.match.score ?? -1
      return rightScore - leftScore
        || left.candidate.lastName.localeCompare(right.candidate.lastName)
        || left.candidate.firstName.localeCompare(right.candidate.firstName)
        || left.candidate._id.toString().localeCompare(right.candidate._id.toString())
    })
    .slice(options.skip, options.skip + options.limit)

  return res.json({
    data,
    pagination: paginationResult(options.page, options.limit, total),
  })
}

export async function getApplicationMatch(req, res) {
  const application = await Application.findOne({
    _id: req.params.applicationId,
    ownerId: req.auth.userId,
    archivedAt: null,
  }).select('candidateId jobId')
  if (!application) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  const [candidate, job] = await Promise.all([
    Candidate.findOne({ _id: application.candidateId, ownerId: req.auth.userId })
      .select('_id skills'),
    Job.findOne({ _id: application.jobId, ownerId: req.auth.userId })
      .select('_id requiredSkills'),
  ])
  if (!candidate || !job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  return res.json({
    data: {
      applicationId: application._id,
      match: matchSkills(job.requiredSkills, candidate.skills),
    },
  })
}
