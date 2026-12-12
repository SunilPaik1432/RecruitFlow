import { validationResult } from 'express-validator'
import Activity from '../models/Activity.js'
import Application, { APPLICATION_STAGES } from '../models/Application.js'
import Candidate from '../models/Candidate.js'
import Job from '../models/Job.js'
import { recordActivity } from '../services/activity-service.js'
import { AppError } from '../utils/app-error.js'
import { getListOptions, paginationResult } from '../utils/list-options.js'
import { pickAllowedBody } from '../utils/request-body.js'

const transitions = {
  new: ['screening', 'rejected'],
  screening: ['interview', 'rejected'],
  interview: ['offer', 'rejected'],
  offer: ['hired', 'rejected'],
  hired: [],
  rejected: [],
}
const applicationSort = ['stage', 'appliedAt', 'createdAt', 'updatedAt']

export function validateApplicationRequest(req, res, next) {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()
  const details = errors.array().map(({ location, msg, path }) => ({
    location,
    field: path,
    message: msg,
  }))
  return next(new AppError(400, 'VALIDATION_ERROR', 'The request contains invalid values.', details))
}

function assertQueryId(value, field) {
  if (value !== undefined && !/^[a-f\d]{24}$/i.test(value)) {
    throw new AppError(400, 'INVALID_ID', `${field} must be a valid resource identifier.`)
  }
}

export async function listApplications(req, res) {
  const options = getListOptions(req.query, applicationSort, '-appliedAt')
  const filter = { ownerId: req.auth.userId, archivedAt: null }

  if (req.query.stage !== undefined) {
    if (!APPLICATION_STAGES.includes(req.query.stage)) {
      throw new AppError(400, 'INVALID_STAGE', 'stage is not a supported application stage.')
    }
    filter.stage = req.query.stage
  }
  assertQueryId(req.query.candidateId, 'candidateId')
  assertQueryId(req.query.jobId, 'jobId')
  if (req.query.candidateId) filter.candidateId = req.query.candidateId
  if (req.query.jobId) filter.jobId = req.query.jobId

  if (options.search) {
    const [candidates, jobs] = await Promise.all([
      Candidate.find({
        ownerId: req.auth.userId,
        $or: [
          { firstName: options.search },
          { lastName: options.search },
          { email: options.search },
        ],
      }).select('_id').lean(),
      Job.find({ ownerId: req.auth.userId, title: options.search }).select('_id').lean(),
    ])
    const candidateIds = candidates.map(({ _id }) => _id)
    const jobIds = jobs.map(({ _id }) => _id)
    if (!candidateIds.length && !jobIds.length) {
      return res.json({
        data: [],
        pagination: paginationResult(options.page, options.limit, 0),
      })
    }
    filter.$or = [
      ...(candidateIds.length ? [{ candidateId: { $in: candidateIds } }] : []),
      ...(jobIds.length ? [{ jobId: { $in: jobIds } }] : []),
    ]
  }

  const [data, total] = await Promise.all([
    Application.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Application.countDocuments(filter),
  ])
  return res.json({ data, pagination: paginationResult(options.page, options.limit, total) })
}

export async function createApplication(req, res) {
  const { candidateId, jobId, source } = pickAllowedBody(req.body, ['candidateId', 'jobId', 'source'])
  const [candidate, job] = await Promise.all([
    Candidate.findOne({ _id: candidateId, ownerId: req.auth.userId }).select('_id'),
    Job.findOne({ _id: jobId, ownerId: req.auth.userId }).select('_id status'),
  ])
  if (!candidate || !job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  if (job.status !== 'open') {
    throw new AppError(409, 'JOB_NOT_OPEN', 'Applications can only be created for open jobs.')
  }

  const application = await Application.create({
    ownerId: req.auth.userId,
    candidateId: candidate._id,
    jobId: job._id,
    source,
    stage: 'new',
  })
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'application',
    entityId: application._id,
    type: 'application.created',
    summary: 'Application created',
  })
  return res.status(201).json({ data: application })
}

export async function getApplication(req, res) {
  const application = await Application.findOne({
    _id: req.params.applicationId,
    ownerId: req.auth.userId,
    archivedAt: null,
  }).lean()
  if (!application) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  const [candidate, job, activities] = await Promise.all([
    Candidate.findOne({ _id: application.candidateId, ownerId: req.auth.userId }).lean(),
    Job.findOne({ _id: application.jobId, ownerId: req.auth.userId }).lean(),
    Activity.find({
      ownerId: req.auth.userId,
      entityType: 'application',
      entityId: application._id,
    }).sort({ createdAt: -1 }).limit(20).lean(),
  ])
  if (!candidate || !job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  return res.json({ data: { application, candidate, job, activities } })
}

export async function changeApplicationStage(req, res) {
  const { stage } = pickAllowedBody(req.body, ['stage'])
  const current = await Application.findOne({
    _id: req.params.applicationId,
    ownerId: req.auth.userId,
    archivedAt: null,
  }).select('stage')
  if (!current) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  if (!transitions[current.stage]?.includes(stage)) {
    throw new AppError(409, 'INVALID_STAGE_TRANSITION', `Cannot move an application from ${current.stage} to ${stage}.`)
  }

  const application = await Application.findOneAndUpdate(
    {
      _id: req.params.applicationId,
      ownerId: req.auth.userId,
      archivedAt: null,
      stage: current.stage,
    },
    { $set: { stage } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!application) {
    throw new AppError(409, 'APPLICATION_CHANGED', 'The application changed; reload it and try again.')
  }
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'application',
    entityId: application._id,
    type: 'application.stage_changed',
    summary: `Application moved to ${stage}`,
  })
  return res.json({ data: application })
}

export async function archiveApplication(req, res) {
  const application = await Application.findOneAndUpdate(
    { _id: req.params.applicationId, ownerId: req.auth.userId, archivedAt: null },
    { $set: { archivedAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!application) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'application',
    entityId: application._id,
    type: 'application.archived',
    summary: 'Application archived',
  })
  return res.status(204).end()
}

export { transitions as applicationTransitions }
