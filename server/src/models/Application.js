import mongoose from 'mongoose'

export const APPLICATION_STAGES = ['new', 'screening', 'interview', 'offer', 'hired', 'rejected']

const applicationSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  candidateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Candidate',
    required: true,
  },
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: true,
  },
  stage: {
    type: String,
    enum: APPLICATION_STAGES,
    default: 'new',
    required: true,
  },
  source: { type: String, trim: true, maxlength: 100 },
  appliedAt: { type: Date, default: Date.now, required: true },
  archivedAt: { type: Date, default: null },
}, {
  timestamps: true,
})

applicationSchema.index(
  { ownerId: 1, candidateId: 1, jobId: 1 },
  { unique: true },
)
applicationSchema.index({ ownerId: 1, stage: 1, updatedAt: -1 })
applicationSchema.index({ ownerId: 1, jobId: 1, stage: 1 })

export default mongoose.model('Application', applicationSchema)
