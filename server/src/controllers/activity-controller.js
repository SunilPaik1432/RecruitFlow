import Activity from '../models/Activity.js'
import { AppError } from '../utils/app-error.js'
import { getListOptions, paginationResult } from '../utils/list-options.js'

const activitySort = ['createdAt']

export async function listActivities(req, res) {
  const options = getListOptions(req.query, activitySort, '-createdAt')
  const filter = { ownerId: req.auth.userId }

  if (req.query.entityType !== undefined) {
    if (!['candidate', 'job', 'application'].includes(req.query.entityType)) {
      throw new AppError(400, 'INVALID_ENTITY_TYPE', 'entityType is not supported.')
    }
    filter.entityType = req.query.entityType
  }
  if (req.query.entityId !== undefined) {
    if (typeof req.query.entityId !== 'string' || !/^[a-f\d]{24}$/i.test(req.query.entityId)) {
      throw new AppError(400, 'INVALID_ID', 'entityId must be a valid resource identifier.')
    }
    filter.entityId = req.query.entityId
  }

  const [data, total] = await Promise.all([
    Activity.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Activity.countDocuments(filter),
  ])
  return res.json({ data, pagination: paginationResult(options.page, options.limit, total) })
}
