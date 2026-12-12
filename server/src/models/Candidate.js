import mongoose from 'mongoose'

const candidateSchema = new mongoose.Schema({
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, maxlength: 32 },
  skills: { type: [String], default: [] },
  experienceYears: { type: Number, min: 0, max: 80 },
  location: { type: String, trim: true, maxlength: 100 },
  notes: { type: String, maxlength: 3000 },
}, {
  timestamps: true,
})

candidateSchema.index({ ownerId: 1, updatedAt: -1 })
candidateSchema.index({ ownerId: 1, email: 1 })

export default mongoose.model('Candidate', candidateSchema)
