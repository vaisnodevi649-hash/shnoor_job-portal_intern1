// Demo data. `npm run seed` wipes and reloads; SEED_ON_START=true loads it only when the database is empty.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Company = require('./models/Company');
const Job = require('./models/Job');
const Application = require('./models/Application');
const Review = require('./models/Review');
const Interview = require('./models/Interview');
const Message = require('./models/Message');
const Notification = require('./models/Notification');
const Report = require('./models/Report');

const PASSWORD = 'password123';
const days = (n) => new Date(Date.now() - n * 864e5);
const logo = (name, bg) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=fff&size=128&bold=true`;

const COMPANIES = [
  { name: 'Nimbus Tech', industry: 'Software', location: 'Bengaluru', size: '201-500', founded: 2014, website: 'https://example.com/nimbus', bg: '4f46e5',
    description: 'Nimbus Tech builds cloud tools that help small businesses run billing, inventory and payroll from one place.' },
  { name: 'BrightLeaf Analytics', industry: 'Data & AI', location: 'Hyderabad', size: '51-200', founded: 2018, website: 'https://example.com/brightleaf', bg: '059669',
    description: 'BrightLeaf turns retail and supply-chain data into forecasts that store managers actually use.' },
  { name: 'Pixel & Pine Studio', industry: 'Design', location: 'Pune', size: '11-50', founded: 2019, website: 'https://example.com/pixelpine', bg: 'db2777',
    description: 'An independent product design studio working with early-stage startups on brand, web and mobile.' },
  { name: 'Ledgerly Finance', industry: 'Fintech', location: 'Mumbai', size: '501-1000', founded: 2011, website: 'https://example.com/ledgerly', bg: 'd97706',
    description: 'Ledgerly provides accounting, tax and lending products for 40,000+ Indian SMEs.' },
];

const JOBS = [
  ['Nimbus Tech', 'Frontend Developer (React)', 'Software Development', ['react', 'javascript', 'typescript', 'css', 'git'], 600000, 1100000, 1, 'Full-time', 'Hybrid', 'Bengaluru'],
  ['Nimbus Tech', 'Backend Engineer – Node.js', 'Software Development', ['node.js', 'express', 'mongodb', 'rest api', 'docker'], 800000, 1500000, 2, 'Full-time', 'Remote', 'Remote'],
  ['Nimbus Tech', 'Full Stack Intern', 'Software Development', ['javascript', 'react', 'node.js', 'git'], 180000, 240000, 0, 'Internship', 'Onsite', 'Bengaluru'],
  ['Nimbus Tech', 'DevOps Engineer', 'Software Development', ['aws', 'docker', 'kubernetes', 'terraform', 'linux', 'ci/cd'], 1200000, 2000000, 3, 'Full-time', 'Hybrid', 'Bengaluru'],
  ['Nimbus Tech', 'HR Executive', 'HR', ['recruitment', 'onboarding', 'hr policies', 'communication'], 350000, 550000, 1, 'Full-time', 'Onsite', 'Bengaluru'],
  ['BrightLeaf Analytics', 'Data Analyst', 'Data Science', ['sql', 'python', 'excel', 'tableau', 'statistics'], 500000, 900000, 1, 'Full-time', 'Hybrid', 'Hyderabad'],
  ['BrightLeaf Analytics', 'Machine Learning Engineer', 'Data Science', ['python', 'machine learning', 'pytorch', 'scikit-learn', 'sql'], 1400000, 2400000, 3, 'Full-time', 'Remote', 'Remote'],
  ['BrightLeaf Analytics', 'Data Science Intern', 'Data Science', ['python', 'pandas', 'numpy', 'statistics'], 200000, 300000, 0, 'Internship', 'Remote', 'Remote'],
  ['BrightLeaf Analytics', 'Python Developer', 'Software Development', ['python', 'django', 'postgresql', 'rest api'], 700000, 1200000, 2, 'Full-time', 'Onsite', 'Hyderabad'],
  ['BrightLeaf Analytics', 'Talent Acquisition Specialist', 'HR', ['talent acquisition', 'recruitment', 'negotiation'], 400000, 700000, 2, 'Full-time', 'Hybrid', 'Hyderabad'],
  ['Pixel & Pine Studio', 'UI/UX Designer', 'Design', ['figma', 'ui design', 'ux design', 'prototyping', 'wireframing'], 500000, 900000, 1, 'Full-time', 'Hybrid', 'Pune'],
  ['Pixel & Pine Studio', 'Brand Designer (Contract)', 'Design', ['illustrator', 'photoshop', 'branding', 'typography'], 60000, 90000, 2, 'Contract', 'Remote', 'Remote'],
  ['Pixel & Pine Studio', 'Digital Marketing Executive', 'Marketing', ['seo', 'social media marketing', 'google analytics', 'content marketing'], 350000, 600000, 1, 'Full-time', 'Onsite', 'Pune'],
  ['Pixel & Pine Studio', 'Content Writer (Part-time)', 'Marketing', ['copywriting', 'seo', 'content marketing'], 180000, 300000, 0, 'Part-time', 'Remote', 'Remote'],
  ['Ledgerly Finance', 'Financial Analyst', 'Finance', ['financial analysis', 'financial modeling', 'excel', 'forecasting'], 700000, 1200000, 2, 'Full-time', 'Onsite', 'Mumbai'],
  ['Ledgerly Finance', 'Accounts Executive', 'Finance', ['accounting', 'tally', 'gst', 'taxation'], 300000, 500000, 1, 'Full-time', 'Onsite', 'Mumbai'],
  ['Ledgerly Finance', 'Performance Marketing Manager', 'Marketing', ['google ads', 'performance marketing', 'google analytics', 'sem'], 1000000, 1600000, 4, 'Full-time', 'Hybrid', 'Mumbai'],
  ['Ledgerly Finance', 'Risk Analyst', 'Finance', ['risk management', 'statistics', 'sql', 'excel'], 800000, 1300000, 2, 'Full-time', 'Hybrid', 'Mumbai'],
];

function describe(title, company, skills) {
  return {
    description: `${company} is hiring a ${title} to join a small, friendly team. You will work closely with product and business teams, own your work end to end, and help shape how we build. We care about clear communication, steady learning and shipping things that customers notice.`,
    responsibilities: [
      `Deliver day-to-day work as a ${title}, from planning to release`,
      `Work with ${skills.slice(0, 2).join(' and ')} on real customer problems`,
      'Review work with teammates and share what you learn',
      'Keep documentation and reporting up to date',
    ],
    qualifications: [
      "Bachelor's degree in a related field, or equivalent experience",
      `Hands-on experience with ${skills.slice(0, 3).join(', ')}`,
      'Good written and spoken English',
    ],
  };
}

async function seed() {
  await Promise.all([User, Company, Job, Application, Review, Interview, Message, Notification, Report].map((M) => M.deleteMany({})));
  const hash = await bcrypt.hash(PASSWORD, 10);

  await User.create({ name: 'Site Admin', email: 'admin@jobportal.dev', password: hash, role: 'admin' });

  const companies = {};
  const recruiters = {};
  const recruiterNames = ['Priya Sharma', 'Arjun Mehta', 'Neha Kulkarni', 'Rohan Desai'];
  for (const [i, c] of COMPANIES.entries()) {
    const { bg, ...data } = c;
    const recruiter = await User.create({ name: recruiterNames[i], email: `recruiter${i + 1}@jobportal.dev`, password: hash, role: 'recruiter', headline: `Hiring at ${c.name}` });
    const company = await Company.create({ ...data, logo: logo(c.name, bg), owner: recruiter._id });
    recruiter.company = company._id;
    await recruiter.save();
    companies[c.name] = company;
    recruiters[c.name] = recruiter;
  }

  const jobs = [];
  for (const [i, [co, title, category, skills, salaryMin, salaryMax, experienceMin, employmentType, workMode, location]] of JOBS.entries()) {
    const posted = days(i % 12);
    jobs.push(await Job.create({
      title, category, skills, salaryMin, salaryMax, experienceMin, employmentType, workMode, location,
      ...describe(title, co, skills),
      company: companies[co]._id, recruiter: recruiters[co]._id, status: 'published', publishedAt: posted, createdAt: posted,
      views: 20 + ((i * 37) % 120), openings: 1 + (i % 3),
    }));
  }

  const seeker = await User.create({
    name: 'Aditi Verma', email: 'seeker@jobportal.dev', password: hash, role: 'seeker',
    headline: 'Frontend developer who enjoys clean UI', location: 'Bengaluru', phone: '+91 98765 43210', experienceYears: 1,
    bio: 'Computer science graduate with a year of experience building React apps. Looking for a product team where I can grow into full stack work.',
    skills: ['javascript', 'react', 'html', 'css', 'git', 'node.js', 'tailwind'],
    education: [{ school: 'State Engineering College', degree: 'B.Tech', field: 'Computer Science', startYear: 2020, endYear: 2024 }],
    experience: [{ company: 'Small web agency', title: 'Junior Web Developer', startDate: '2024-07', endDate: 'Present', description: 'Built React landing pages and dashboards for 6 clients.' }],
    certifications: [{ name: 'JavaScript Algorithms', issuer: 'freeCodeCamp', year: 2023 }],
    preferences: { categories: ['Software Development'], workModes: ['Remote', 'Hybrid'], employmentTypes: ['Full-time'], locations: ['Bengaluru'] },
  });
  const seeker2 = await User.create({
    name: 'Karan Iyer', email: 'seeker2@jobportal.dev', password: hash, role: 'seeker',
    headline: 'Aspiring data analyst', location: 'Hyderabad', experienceYears: 0,
    skills: ['python', 'sql', 'excel', 'pandas', 'statistics'],
    preferences: { categories: ['Data Science'] },
  });

  const byTitle = Object.fromEntries(jobs.map((j) => [j.title, j]));
  const apply = (s, title, status, score) => {
    const j = byTitle[title];
    const history = ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Selected'];
    const upto = status === 'Rejected' ? ['Applied', 'Rejected'] : history.slice(0, history.indexOf(status) + 1);
    return Application.create({ job: j._id, seeker: s._id, recruiter: j.recruiter, status, matchScore: score, history: upto.map((st) => ({ status: st })), resumeName: 'resume.pdf' });
  };
  const a1 = await apply(seeker, 'Frontend Developer (React)', 'Interview', 82);
  await apply(seeker, 'Full Stack Intern', 'Shortlisted', 77);
  await apply(seeker, 'UI/UX Designer', 'Rejected', 31);
  await apply(seeker2, 'Data Analyst', 'Under Review', 74);
  await apply(seeker2, 'Data Science Intern', 'Applied', 88);

  const fe = byTitle['Frontend Developer (React)'];
  await Interview.create({
    application: a1._id, job: fe._id, seeker: seeker._id, recruiter: fe.recruiter,
    date: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), time: '11:00', mode: 'Video',
    meetingLink: 'https://meet.google.com/abc-defg-hij', notes: 'Technical round: React basics and a small live exercise.',
  });
  seeker.savedJobs = [byTitle['Backend Engineer – Node.js']._id, byTitle['DevOps Engineer']._id];
  await seeker.save();

  await Message.create([
    { from: fe.recruiter, to: seeker._id, text: 'Hi Aditi, thanks for applying! Are you free for a call on Thursday?', createdAt: days(1) },
    { from: seeker._id, to: fe.recruiter, text: 'Hi Priya, yes, Thursday works for me. Thank you!', createdAt: days(1), read: true },
  ]);
  await Notification.create([
    { user: seeker._id, type: 'interview', text: 'Interview scheduled for Frontend Developer (React)', link: '/interviews' },
    { user: seeker._id, type: 'application', text: 'Your application for Full Stack Intern is now: Shortlisted', link: '/dashboard' },
  ]);
  await Review.create([
    { company: companies['Nimbus Tech']._id, user: seeker._id, rating: 4, title: 'Quick, respectful process', comment: 'Recruiter replied within two days and the interview was well organised.', interviewExperience: 'Positive' },
    { company: companies['BrightLeaf Analytics']._id, user: seeker2._id, rating: 5, title: 'Great culture', comment: 'Clear job description and helpful feedback after the first round.', interviewExperience: 'Positive' },
    { company: companies['Nimbus Tech']._id, user: seeker2._id, rating: 3, title: 'Okay', comment: 'Took a while to hear back, but the team was friendly.', interviewExperience: 'Neutral' },
  ]);
  console.log(`Seeded demo data. All demo accounts use the password "${PASSWORD}".`);
}

async function seedIfEmpty() {
  if (await User.estimatedDocumentCount()) return;
  await seed();
}

module.exports = { seed, seedIfEmpty };

if (require.main === module) {
  mongoose
    .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/jobportal')
    .then(seed)
    .then(() => mongoose.disconnect())
    .catch((e) => { console.error(e); process.exit(1); });
}
