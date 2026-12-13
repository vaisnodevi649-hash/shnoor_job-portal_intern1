const User = require('../models/User');
const { candidateProfile } = require('./matcher');

// Load a seeker together with the text of their primary resume.
async function loadCandidate(userId) {
  const user = await User.findById(userId).select('+resumes.text');
  if (!user) return null;
  const primary = user.resumes.find((r) => r.isPrimary) || user.resumes[user.resumes.length - 1];
  return { user, candidate: candidateProfile(user, primary ? primary.text || '' : '') };
}

function profileCompletion(u) {
  const checks = [
    ['Name', !!u.name],
    ['Headline', !!u.headline],
    ['Phone', !!u.phone],
    ['Location', !!u.location],
    ['About you', !!u.bio],
    ['At least 3 skills', (u.skills || []).length >= 3],
    ['Education', (u.education || []).length > 0],
    ['Experience', (u.experience || []).length > 0],
    ['Certifications', (u.certifications || []).length > 0],
    ['Portfolio link', (u.portfolio || []).length > 0],
    ['Resume', (u.resumes || []).length > 0],
    ['Job preferences', !!(u.preferences && ((u.preferences.categories || []).length || (u.preferences.workModes || []).length))],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return { percent: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([n]) => n) };
}

module.exports = { loadCandidate, profileCompletion };
