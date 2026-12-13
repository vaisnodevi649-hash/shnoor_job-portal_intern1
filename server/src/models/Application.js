const mongoose = require('mongoose');

const STATUSES = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Selected', 'Rejected'];

const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    seeker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resumeId: mongoose.Schema.Types.ObjectId,
    resumeName: String,
    coverLetter: String,
    status: { type: String, enum: STATUSES, default: 'Applied' },
    matchScore: Number,
    recruiterNotes: String,
    history: [{ status: String, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);

applicationSchema.index({ job: 1, seeker: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
