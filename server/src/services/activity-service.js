import Activity from '../models/Activity.js'

export function recordActivity({ ownerId, entityType, entityId, type, summary }) {
  return Activity.create({
    ownerId,
    actorId: ownerId,
    entityType,
    entityId,
    type,
    summary,
  })
}
