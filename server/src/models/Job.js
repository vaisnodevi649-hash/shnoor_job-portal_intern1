const mongoose = require('mongoose');

const CATEGORIES = ['Software Development', 'Marketing', 'Finance', 'HR', 'Design', 'Data Science'];
const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship'];
const WORK_MODES = ['Remote', 'Onsite', 'Hybrid'];

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, required: true },
    responsibilities: [String],
    qualifications: [String],
    skills: [String],
    salaryMin: Number,
    salaryMax: Number,
    currency: { type: String, default: 'INR' },
    experienceMin: { type: Number, default: 0 },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, default: 'Full-time' },
    workMode: { type: String, enum: WORK_MODES, default: 'Onsite' },
    location: String,
    openings: { type: Number, default: 1 },
    deadline: Date,
    status: { type: String, enum: ['draft', 'published', 'closed'], default: 'published' },
    publishedAt: Date,
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, publishedAt: -1 });
jobSchema.index({ recruiter: 1 });

module.exports = mongoose.model('Job', jobSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.EMPLOYMENT_TYPES = EMPLOYMENT_TYPES;
module.exports.WORK_MODES = WORK_MODES;
