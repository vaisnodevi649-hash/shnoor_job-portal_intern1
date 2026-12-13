// Resume analysis and job matching.
// Skills are found with a dictionary lookup, then jobs are scored on skill
// overlap, experience, stated preferences and overall text similarity.

const SKILLS = [
  // software
  'javascript', 'typescript', 'python', 'java', 'c', 'c++', 'c#', 'go', 'rust', 'php', 'ruby', 'kotlin', 'swift', 'dart',
  'html', 'css', 'sass', 'tailwind', 'bootstrap', 'react', 'next.js', 'vue', 'angular', 'svelte', 'redux',
  'node.js', 'express', 'django', 'flask', 'fastapi', 'spring', 'spring boot', '.net', 'laravel', 'rails',
  'flutter', 'react native', 'android', 'ios',
  'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'firebase', 'graphql', 'rest api', 'microservices',
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'jenkins', 'ci/cd', 'linux', 'git', 'github',
  'jest', 'cypress', 'selenium', 'unit testing', 'agile', 'scrum', 'jira', 'system design', 'data structures', 'algorithms',
  // data
  'machine learning', 'deep learning', 'nlp', 'computer vision', 'tensorflow', 'pytorch', 'keras', 'scikit-learn',
  'pandas', 'numpy', 'matplotlib', 'statistics', 'r', 'tableau', 'power bi', 'excel', 'data analysis',
  'data visualization', 'big data', 'spark', 'hadoop', 'etl', 'airflow', 'llm', 'generative ai',
  // design
  'figma', 'adobe xd', 'sketch', 'photoshop', 'illustrator', 'ui design', 'ux design', 'ux research',
  'wireframing', 'prototyping', 'typography', 'branding', 'motion design',
  // marketing
  'seo', 'sem', 'google ads', 'google analytics', 'social media marketing', 'content marketing', 'email marketing',
  'copywriting', 'market research', 'hubspot', 'brand strategy', 'performance marketing',
  // finance
  'accounting', 'financial analysis', 'financial modeling', 'budgeting', 'forecasting', 'taxation', 'auditing',
  'tally', 'gst', 'quickbooks', 'investment analysis', 'risk management', 'valuation',
  // hr
  'recruitment', 'talent acquisition', 'onboarding', 'payroll', 'employee relations', 'hr policies',
  'performance management', 'hris', 'training and development', 'compensation',
  // soft
  'communication', 'leadership', 'teamwork', 'problem solving', 'project management', 'negotiation', 'presentation',
];

const ALIASES = {
  js: 'javascript', ts: 'typescript', node: 'node.js', nodejs: 'node.js', reactjs: 'react', 'react.js': 'react',
  vuejs: 'vue', nextjs: 'next.js', postgres: 'postgresql', mongo: 'mongodb', k8s: 'kubernetes', ml: 'machine learning',
  dl: 'deep learning', sklearn: 'scikit-learn', 'ms excel': 'excel', powerbi: 'power bi', golang: 'go',
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const skillRegex = (s) => new RegExp(`(^|[^a-z0-9+#.])${escape(s)}(?![a-z0-9+#])`, 'i');
const SKILL_PATTERNS = SKILLS.map((s) => [s, skillRegex(s)]);
const ALIAS_PATTERNS = Object.entries(ALIASES).map(([a, s]) => [s, skillRegex(a)]);

const norm = (s) => {
  const k = String(s || '').trim().toLowerCase();
  return ALIASES[k] || k;
};

function extractSkills(text) {
  if (!text) return [];
  const found = new Set();
  // Single letters like "c" and "r" cause false positives in prose, so only
  // count them when they appear in a list-like context.
  for (const [s, re] of SKILL_PATTERNS) {
    if (s.length === 1) {
      if (new RegExp(`(^|[,|•/\\n:])\\s*${s}\\s*([,|•/\\n]|$)`, 'im').test(text)) found.add(s);
    } else if (re.test(text)) found.add(s);
  }
  for (const [s, re] of ALIAS_PATTERNS) if (re.test(text)) found.add(s);
  return [...found];
}

function extractYears(text) {
  const matches = [...String(text || '').matchAll(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)/gi)].map((m) => Number(m[1]));
  const plausible = matches.filter((n) => n > 0 && n < 45);
  return plausible.length ? Math.max(...plausible) : 0;
}

const SECTION_HINTS = {
  summary: /\b(summary|objective|profile|about me)\b/i,
  education: /\b(education|academic|qualification)s?\b/i,
  experience: /\b(experience|employment|work history|internship)s?\b/i,
  skills: /\b(skills|technical skills|competencies)\b/i,
  projects: /\bprojects?\b/i,
  certifications: /\b(certifications?|certificates?|courses)\b/i,
};

const DEGREES = [
  ['PhD', /\b(ph\.?d|doctorate)\b/i],
  ['Master’s', /\b(m\.?tech|m\.?sc|mba|m\.?e\b|master'?s?|mca|m\.?com)\b/i],
  ['Bachelor’s', /\b(b\.?tech|b\.?e\b|b\.?sc|bca|bba|b\.?com|bachelor'?s?)\b/i],
  ['Diploma', /\bdiploma\b/i],
];

function analyzeResume(text) {
  const clean = String(text || '');
  const words = clean.split(/\s+/).filter(Boolean).length;
  const skills = extractSkills(clean);
  const sections = Object.fromEntries(Object.entries(SECTION_HINTS).map(([k, re]) => [k, re.test(clean)]));
  const qualifications = DEGREES.filter(([, re]) => re.test(clean)).map(([d]) => d);
  const experienceYears = extractYears(clean);
  const contact = {
    email: /[\w.+-]+@[\w-]+\.[\w.]+/.test(clean),
    phone: /(\+?\d[\d\s-]{8,}\d)/.test(clean),
    linkedin: /linkedin\.com/i.test(clean),
    github: /github\.com/i.test(clean),
  };
  const quantified = (clean.match(/\b\d+(\.\d+)?\s*(%|percent|x\b|k\b|lakh|crore|users|customers)/gi) || []).length;
  const actionVerbs = (clean.match(/\b(led|built|designed|developed|improved|increased|reduced|launched|managed|created|implemented|delivered|optimized)\b/gi) || []).length;

  const suggestions = [];
  if (!text) suggestions.push('We could not read any text from this file. Upload a text-based PDF or DOCX, not a scanned image.');
  else {
    for (const [k, present] of Object.entries(sections)) {
      if (!present) suggestions.push(`Add a clear "${k[0].toUpperCase() + k.slice(1)}" section.`);
    }
    if (skills.length < 6) suggestions.push('List more specific skills and tools. Recruiters and filters look for exact keywords.');
    if (!contact.email) suggestions.push('Include an email address.');
    if (!contact.phone) suggestions.push('Include a phone number.');
    if (!contact.linkedin) suggestions.push('Add your LinkedIn profile link.');
    if (!contact.github && skills.some((s) => ['javascript', 'python', 'java', 'react', 'node.js'].includes(s))) {
      suggestions.push('Add a GitHub or portfolio link to show your code.');
    }
    if (quantified < 2) suggestions.push('Quantify achievements, for example "cut load time by 40%" or "served 5k users".');
    if (actionVerbs < 3) suggestions.push('Start bullet points with action verbs such as built, led or improved.');
    if (words < 200) suggestions.push('The resume is quite short. Add detail on projects and responsibilities.');
    if (words > 1200) suggestions.push('The resume is long. Try to keep it to 1–2 pages.');
  }

  let score = 0;
  score += Object.values(sections).filter(Boolean).length * 8; // up to 48
  score += Math.min(skills.length, 12) * 2; // up to 24
  score += Object.values(contact).filter(Boolean).length * 3; // up to 12
  score += Math.min(quantified, 4) * 2; // up to 8
  score += Math.min(actionVerbs, 4) * 2; // up to 8
  score = text ? Math.min(100, score) : 0;

  return { score, wordCount: words, skills, qualifications, experienceYears, sections, contact, suggestions };
}

const STOP = new Set('a an the and or of to in for on with at by from as is are be this that we you our your will can job role work team'.split(' '));
const tokens = (t) => String(t || '').toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 1 && !STOP.has(w));

function cosine(a, b) {
  const fa = new Map();
  const fb = new Map();
  a.forEach((w) => fa.set(w, (fa.get(w) || 0) + 1));
  b.forEach((w) => fb.set(w, (fb.get(w) || 0) + 1));
  let dot = 0;
  for (const [w, c] of fa) if (fb.has(w)) dot += c * fb.get(w);
  const mag = (m) => Math.sqrt([...m.values()].reduce((s, c) => s + c * c, 0));
  const d = mag(fa) * mag(fb);
  return d ? dot / d : 0;
}

// Build one picture of the candidate from their profile and primary resume.
function candidateProfile(user, resumeText = '') {
  const skills = new Set((user.skills || []).map(norm));
  extractSkills(resumeText).forEach((s) => skills.add(s));
  const years = Math.max(user.experienceYears || 0, extractYears(resumeText));
  const text = [
    user.headline, user.bio, [...skills].join(' '),
    ...(user.experience || []).map((e) => `${e.title} ${e.description || ''}`),
    resumeText.slice(0, 5000),
  ].join(' ');
  return { skills, years, text: tokens(text), prefs: user.preferences || {} };
}

function matchJob(candidate, job) {
  const required = [...new Set((job.skills || []).map(norm))];
  const matched = required.filter((s) => candidate.skills.has(s));
  const missing = required.filter((s) => !candidate.skills.has(s));
  const skillScore = required.length ? matched.length / required.length : 0.5;

  const need = job.experienceMin || 0;
  const expScore = need === 0 ? 1 : Math.min(1, candidate.years / need);

  const p = candidate.prefs;
  let prefHits = 0;
  let prefTotal = 0;
  const check = (list, value) => {
    if (list && list.length) {
      prefTotal++;
      if (list.some((x) => String(x).toLowerCase() === String(value || '').toLowerCase())) prefHits++;
    }
  };
  check(p.categories, job.category);
  check(p.employmentTypes, job.employmentType);
  check(p.workModes, job.workMode);
  if (p.locations && p.locations.length) {
    prefTotal++;
    if (job.workMode === 'Remote' || p.locations.some((l) => (job.location || '').toLowerCase().includes(String(l).toLowerCase()))) prefHits++;
  }
  if (p.minSalary) {
    prefTotal++;
    if ((job.salaryMax || job.salaryMin || 0) >= p.minSalary) prefHits++;
  }
  const prefScore = prefTotal ? prefHits / prefTotal : 0.5;

  const jobText = tokens(`${job.title} ${job.description} ${(job.skills || []).join(' ')} ${(job.qualifications || []).join(' ')}`);
  const textScore = Math.min(1, cosine(candidate.text, jobText) * 2.5);

  const score = Math.round((skillScore * 0.55 + expScore * 0.2 + prefScore * 0.1 + textScore * 0.15) * 100);
  return { score, matched, missing, breakdown: { skills: Math.round(skillScore * 100), experience: Math.round(expScore * 100), preferences: Math.round(prefScore * 100), relevance: Math.round(textScore * 100) } };
}

function skillGap(candidate, job) {
  const { matched, missing, score } = matchJob(candidate, job);
  const expGap = Math.max(0, (job.experienceMin || 0) - candidate.years);
  return {
    score,
    matched,
    missing,
    experienceGap: expGap,
    learning: missing.map((s) => ({
      skill: s,
      search: `https://www.google.com/search?q=${encodeURIComponent(`learn ${s} free course`)}`,
    })),
    summary: missing.length
      ? `You have ${matched.length} of ${matched.length + missing.length} required skills. Focus on ${missing.slice(0, 3).join(', ')}.`
      : 'You have every skill listed for this job.',
  };
}

module.exports = { SKILLS, extractSkills, analyzeResume, candidateProfile, matchJob, skillGap, norm };
