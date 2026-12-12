import mongoose from 'mongoose'

const jobSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  department: { type: String, trim: true, maxlength: 100 },
  location: { type: String, trim: true, maxlength: 100 },
  description: { type: String, maxlength: 5000 },
  requiredSkills: { type: [String], default: [] },
  preferredSkills: { type: [String], default: [] },
  status: {
    type: String,
    enum: ['open', 'paused', 'closed'],
    default: 'open',
    required: true,
  },
}, {
  timestamps: true,
})

jobSchema.index({ ownerId: 1, updatedAt: -1 })
jobSchema.index({ ownerId: 1, status: 1 })

export default mongoose.model('Job', jobSchema)
