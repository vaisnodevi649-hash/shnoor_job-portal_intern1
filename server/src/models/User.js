const mongoose = require('mongoose');
const { Schema } = mongoose;

const resumeSchema = new Schema({
  filename: String,
  originalName: String,
  mimetype: String,
  size: Number,
  text: { type: String, select: false },
  isPrimary: { type: Boolean, default: false },
  uploadedAt: { type: Date, default: Date.now },
});

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['seeker', 'recruiter', 'admin'], default: 'seeker' },
    isActive: { type: Boolean, default: true },

    phone: String,
    location: String,
    headline: String,
    bio: String,
    avatar: String,
    experienceYears: { type: Number, default: 0 },
    skills: [String],
    education: [{ school: String, degree: String, field: String, startYear: Number, endYear: Number }],
    experience: [{ company: String, title: String, startDate: String, endDate: String, description: String }],
    certifications: [{ name: String, issuer: String, year: Number, url: String }],
    portfolio: [{ label: String, url: String }],
    preferences: {
      categories: [String],
      employmentTypes: [String],
      workModes: [String],
      locations: [String],
      minSalary: Number,
    },
    resumes: [resumeSchema],
    savedJobs: [{ type: Schema.Types.ObjectId, ref: 'Job' }],

    company: { type: Schema.Types.ObjectId, ref: 'Company' },

    resetToken: { type: String, select: false },
    resetTokenExp: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.methods.toSafe = function () {
  const o = this.toObject();
  delete o.password;
  delete o.resetToken;
  delete o.resetTokenExp;
  if (o.resumes) o.resumes = o.resumes.map(({ text, ...r }) => r);
  return o;
};

module.exports = mongoose.model('User', userSchema);
