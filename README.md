# HireHub – Job Portal

A job portal that connects job seekers and recruiters. Seekers build a profile, upload resumes, search and save jobs, apply, and track progress. Recruiters post jobs, review ranked applicants, schedule interviews and see hiring analytics. Admins moderate users, jobs and reported content.

**Stack:** React (Vite, Tailwind) · Node.js / Express · MongoDB (Mongoose) · Socket.io

## Features

- Sign up, log in, log out, forgot/reset password, with roles: job seeker, recruiter, admin
- Seeker dashboard: recommended jobs, applications with status history, saved jobs, interviews, profile strength
- Profile: personal details, skills, education, experience, certifications, portfolio links, job preferences
- Resumes: upload, replace, download and delete PDF or DOCX files, pick a primary resume
- Resume analysis: skills, qualifications and years of experience found, plus missing sections and tips
- Job matching: each job gets a match score from skills, experience, preferences and text relevance
- Skill gap: required skills you have or are missing for each job, with course search links
- Job search by keyword, title, company, skills and location, with filters for salary, experience, type, work mode and posting date
- Job posting: create, edit, save as draft, publish, close, delete; six categories
- Applications: Applied → Under Review → Shortlisted → Interview → Selected / Rejected
- Interview scheduling: date, time, mode, meeting link, reschedule, cancel
- Real-time messaging and notifications (Socket.io)
- Company pages with open jobs, ratings and reviews
- Recruiter analytics: applications over time, pipeline, views and apply rate for each job
- Admin: platform stats, manage users, jobs and applications, resolve reports
- Light and dark theme, responsive layout

## Project structure

```
client/          React app
  src/pages/     one file per screen
  src/components shared UI and layout
server/
  src/models/    Mongoose schemas
  src/routes/    REST API
  src/services/  matching, resume parsing, notifications
  src/seed.js    demo data
```

In production, Express serves the built React app, so everything runs as a **single service**.

## Run locally

You need Node 18+ and a MongoDB connection string (local or free [MongoDB Atlas](https://www.mongodb.com/atlas)).

```bash
cp server/.env.example server/.env   # put your MONGO_URI in it
npm run install-all
npm run seed                          # optional: demo data

npm run dev:server                    # API on :5000
npm run dev:client                    # app on :5173 (in a second terminal)
```

## Deploy (Render, free)

1. Create a free MongoDB Atlas cluster. Under Network Access allow `0.0.0.0/0`, then copy the connection string.
2. Push this repo to GitHub.
3. On Render choose **New → Blueprint** and select the repo. `render.yaml` sets up everything.
4. Paste your `MONGO_URI` when asked. Deploy.

Demo data loads automatically on first start.

## Demo accounts

Password for all of them: `password123`

| Role | Email |
|---|---|
| Job seeker | seeker@jobportal.dev |
| Job seeker | seeker2@jobportal.dev |
| Recruiter | recruiter1@jobportal.dev (to recruiter4) |
| Admin | admin@jobportal.dev |

## Notes

- Email is not set up yet. With `DEMO_RESET_LINKS=true` the reset link is shown on screen. **Turn this off before real users sign up.** Otherwise anyone who knows an email address can reset that account's password.
- Uploaded resumes are kept on the server's disk. Render's free tier clears the disk on each redeploy. Use Cloudinary or S3 for permanent storage.
- Resume analysis and matching run in the app itself, using keyword and skill extraction plus text similarity. No external AI service is needed.
