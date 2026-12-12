import mongoose from 'mongoose'

const activitySchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  actorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  entityType: {
    type: String,
    enum: ['candidate', 'job', 'application'],
    required: true,
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  type: { type: String, required: true, maxlength: 60 },
  summary: { type: String, required: true, maxlength: 300 },
}, {
  timestamps: { createdAt: true, updatedAt: false },
})

activitySchema.index({ ownerId: 1, createdAt: -1 })
activitySchema.index({ ownerId: 1, entityType: 1, entityId: 1, createdAt: -1 })

export default mongoose.model('Activity', activitySchema)
