import { validationResult } from 'express-validator'
import Application from '../models/Application.js'
import Job from '../models/Job.js'
import { recordActivity } from '../services/activity-service.js'
import { AppError } from '../utils/app-error.js'
import { getListOptions, paginationResult } from '../utils/list-options.js'
import { pickAllowedBody } from '../utils/request-body.js'

const jobFields = [
  'title',
  'department',
  'location',
  'description',
  'requiredSkills',
  'preferredSkills',
  'status',
]
const jobSort = ['title', 'department', 'location', 'status', 'createdAt', 'updatedAt']

const validateRequest = (req, res, next) => {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()
  return next(new AppError(400, 'VALIDATION_ERROR', 'The request contains invalid values.', errors.array().map(({ location, msg, path }) => ({
    location,
    field: path,
    message: msg,
  }))))
}

export async function listJobs(req, res) {
  const options = getListOptions(req.query, jobSort)
  const filter = { ownerId: req.auth.userId }

  if (options.search) {
    filter.$or = [
      { title: options.search },
      { department: options.search },
      { location: options.search },
      { description: options.search },
    ]
  }
  if (req.query.status !== undefined) {
    if (!['open', 'paused', 'closed'].includes(req.query.status)) {
      throw new AppError(400, 'INVALID_STATUS', 'status must be open, paused, or closed.')
    }
    filter.status = req.query.status
  }

  const [data, total] = await Promise.all([
    Job.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Job.countDocuments(filter),
  ])
  return res.json({ data, pagination: paginationResult(options.page, options.limit, total) })
}

export async function createJob(req, res) {
  const input = pickAllowedBody(req.body, jobFields)
  const job = await Job.create({ ...input, ownerId: req.auth.userId })
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'job',
    entityId: job._id,
    type: 'job.created',
    summary: 'Job created',
  })
  return res.status(201).json({ data: job })
}

export async function getJob(req, res) {
  const job = await Job.findOne({
    _id: req.params.jobId,
    ownerId: req.auth.userId,
  }).lean()
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }

  const applications = await Application.find({
    ownerId: req.auth.userId,
    jobId: job._id,
    archivedAt: null,
  })
    .sort({ updatedAt: -1, _id: -1 })
    .limit(20)
    .lean()
  return res.json({ data: { job, applications } })
}

export async function updateJob(req, res) {
  const input = pickAllowedBody(req.body, jobFields)
  if (!Object.keys(input).length) {
    throw new AppError(400, 'EMPTY_UPDATE', 'Provide at least one job field to update.')
  }

  const job = await Job.findOneAndUpdate(
    { _id: req.params.jobId, ownerId: req.auth.userId },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  )
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'job',
    entityId: job._id,
    type: 'job.updated',
    summary: 'Job updated',
  })
  return res.json({ data: job })
}

export async function deleteJob(req, res) {
  const job = await Job.findOne({
    _id: req.params.jobId,
    ownerId: req.auth.userId,
  })
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found.')
  }
  if (await Application.exists({ ownerId: req.auth.userId, jobId: job._id })) {
    throw new AppError(409, 'RESOURCE_IN_USE', 'A job with applications cannot be deleted.')
  }

  await Job.deleteOne({ _id: job._id, ownerId: req.auth.userId })
  await recordActivity({
    ownerId: req.auth.userId,
    entityType: 'job',
    entityId: job._id,
    type: 'job.deleted',
    summary: 'Job deleted',
  })
  return res.status(204).end()
}

export { validateRequest as validateJobRequest }
