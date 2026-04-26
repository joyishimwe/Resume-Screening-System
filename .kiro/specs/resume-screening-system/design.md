# Design Document — Resume Screening System

## Overview

The Resume Screening System (RSS) is a full-stack recruitment platform that automates the end-to-end hiring pipeline. Recruiters post jobs; candidates upload CVs; an ML service classifies resumes; a scheduled job screens applications after deadlines; candidates receive in-app and email notifications of outcomes.

The system is composed of four independently runnable processes:

| Process | Technology | Port |
|---|---|---|
| Frontend SPA | React + Vite | 5173 |
| Backend API | Node.js + Express | 5000 |
| ML Service | Python + Flask | 5001 |
| Database | MySQL | 3306 |

---

## Architecture

```mermaid
graph TD
    Browser["Browser (React SPA)"]
    API["Express API\n:5000"]
    ML["Flask ML Service\n:5001"]
    DB["MySQL\n:3306"]
    Cron["Deadline Checker\n(hourly cron)"]
    Email["Nodemailer\n(Ethereal SMTP)"]

    Browser -- "REST / JSON\nBearer JWT" --> API
    API -- "mysql2/promise pool" --> DB
    API -- "HTTP POST /screen-batch\n/predict" --> ML
    Cron -- "runs inside API process" --> DB
    Cron -- "HTTP POST /screen-batch" --> ML
    Cron -- "SMTP" --> Email
    API -- "SMTP" --> Email
```

The frontend communicates exclusively with the Express API. The ML service is an internal dependency — it is never called directly from the browser. The Deadline Checker runs inside the same Node.js process as the API, started via `setInterval` on server boot.

---

## Components and Interfaces

### Frontend (React + Vite)

Routing is handled by React Router v6. Three role-based layout trees are protected by a `ProtectedRoute` component that reads `irs_token` and `irs_user` from `localStorage`.

| Route prefix | Role | Key pages |
|---|---|---|
| `/admin` | admin | Dashboard, ManageUsers, AddUser, Settings |
| `/recruiter` | recruiter | Dashboard, PostJob, MyJobs, Applicants, AIResults |
| `/candidate` | candidate | Dashboard, MatchingJobs, MyApplications, Notifications, Profile |

All API calls are centralised in `client/src/api.js`, which attaches the JWT `Authorization: Bearer <token>` header automatically.

### Backend API (Express)

Mounted route prefixes:

| Prefix | File | Responsibility |
|---|---|---|
| `/api/auth` | `routes/auth.js` | Login for all roles, JWT issuance |
| `/api/candidates` | `routes/candidates.js` | Self-registration, candidate login, profile, matching jobs, stats |
| `/api/users` | `routes/users.js` | Admin user management (recruiters + candidates) |
| `/api/jobs` | `routes/jobs.js` | Job CRUD with ownership checks |
| `/api/applications` | `routes/applications.js` | Apply, list mine, list for recruiter |
| `/api/resume` | `routes/resume.js` | CV upload, text extraction, auto-apply |
| `/api/screening` | `routes/screening.js` | Manual screening trigger, AI results view |
| `/api/notifications` | `routes/notifications.js` | In-app notifications, mark-read |

Static files under `server/uploads/` are served at `/uploads/*`.

### Auth Middleware (RBAC)

`server/middleware/auth.js` is a factory that returns an Express middleware:

```
auth(roles[]) → middleware
```

It verifies the `Authorization: Bearer <token>` header using `jsonwebtoken`. If the decoded role is not in the `roles` array it returns 403. The decoded payload is attached to `req.user` and contains `{ id, email, role, name, candidate_id }`.

### ML Service (Flask)

Three endpoints:

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/predict` | Single resume classification |
| `POST` | `/screen-batch` | Batch classification for deadline screening |
| `GET` | `/health` | Model metadata and health check |

Models are loaded once at startup from `ml/models/`:
- `role_classifier.pkl` — TF-IDF + Random Forest pipeline (200 trees)
- `shortlist_models.pkl` — per-role shortlisting pipelines (100 trees each)
- `label_encoder.pkl` — role label encoder
- `metadata.json` — accuracy, CV scores, supported roles, skill keywords

### Deadline Checker (Cron)

`server/jobs/deadlineChecker.js` exports `startDeadlineChecker()`, called once on server boot. It runs `checkDeadlines()` immediately and then every 60 minutes via `setInterval`.

### Notification Service

`server/utils/email.js` provides two functions:
- `sendAutoApplyEmail(email, name, jobTitle, matchScore, location)` — sent on auto-apply
- `sendShortlistEmail(email, name, jobTitle, shortlisted)` — sent after deadline screening

Both use Nodemailer with Ethereal (test SMTP). Failures are caught and logged; they never propagate to callers.

---

## Data Models

### Entity-Relationship Overview

```mermaid
erDiagram
    users {
        int id PK
        varchar full_name
        varchar email
        varchar password_hash
        varchar phone
        enum role
        varchar department
        tinyint is_active
        timestamp created_at
    }
    candidates {
        int id PK
        varchar full_name
        varchar email
        varchar password_hash
        varchar phone
        varchar address
        date date_of_birth
        enum gender
        enum education
        text skills
        int experience
        varchar resume_path
        longtext resume_text
        tinyint is_active
        timestamp created_at
    }
    jobs {
        int id PK
        varchar title
        text description
        text required_skills
        int required_experience
        varchar required_education
        varchar location
        enum job_type
        date deadline
        enum status
        int created_by FK
        timestamp created_at
    }
    applications {
        int id PK
        int candidate_id FK
        int job_id FK
        varchar resume_path
        longtext resume_text
        enum status
        tinyint auto_applied
        decimal match_score
        timestamp screened_at
        timestamp created_at
    }
    resume_features {
        int id PK
        int application_id FK
        text extracted_skills
        int extracted_experience
        varchar extracted_education
        text matched_skills
        decimal match_confidence
        varchar predicted_role
    }
    notifications {
        int id PK
        int candidate_id FK
        enum type
        varchar title
        text message
        int job_id FK
        tinyint is_read
        timestamp created_at
    }
    screening_logs {
        int id PK
        int application_id FK
        enum action
        int performed_by FK
        text note
        timestamp created_at
    }

    users ||--o{ jobs : "creates"
    candidates ||--o{ applications : "submits"
    jobs ||--o{ applications : "receives"
    applications ||--o| resume_features : "has"
    applications ||--o{ screening_logs : "logged by"
    candidates ||--o{ notifications : "receives"
    jobs ||--o{ notifications : "referenced by"
```

### Key Field Notes

- `applications.status` — `ENUM('pending', 'shortlisted', 'not_shortlisted')`, default `pending`
- `applications.auto_applied` — `1` when created by the Resume_Service on upload, `0` for manual
- `applications.resume_text` — snapshot of the CV text at time of application; updated when candidate re-uploads
- `jobs.status` — set to `closed` by Deadline_Checker after screening completes
- `screening_logs.action` — `ENUM('auto_applied', 'screened', 'shortlisted', 'rejected', 'reviewed')`
- `users.role` — `ENUM('admin', 'recruiter')` only; candidates are stored in the separate `candidates` table

---

## API Endpoints Summary

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Login for admin and recruiter roles |
| `POST` | `/api/candidates/login` | Public | Login for candidates |
| `POST` | `/api/candidates/register` | Public | Candidate self-registration |

### Jobs

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/jobs` | Public | All jobs |
| `GET` | `/api/jobs/:id` | Public | Single job |
| `POST` | `/api/jobs` | recruiter, admin | Create job |
| `PUT` | `/api/jobs/:id` | recruiter (own), admin | Update job |
| `PATCH` | `/api/jobs/:id/status` | recruiter (own), admin | Toggle status |
| `DELETE` | `/api/jobs/:id` | recruiter (own), admin | Delete job + cascade |

### Applications

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/applications` | recruiter, admin | All applications for recruiter's jobs |
| `GET` | `/api/applications/mine` | candidate | Candidate's own applications |
| `POST` | `/api/applications` | candidate | Manual apply |

### Resume

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/resume/upload` | candidate | Upload CV, extract text, auto-apply |
| `GET` | `/api/resume/status` | candidate | Check if CV is uploaded |

### Candidates

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/candidates/jobs` | candidate | Matching jobs (skill + education filter) |
| `GET` | `/api/candidates/stats` | candidate | Application counts |
| `PUT` | `/api/candidates/me` | candidate | Update own profile |
| `PUT` | `/api/candidates/me/password` | candidate | Change own password |

### Notifications

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/notifications` | candidate | All notifications |
| `PATCH` | `/api/notifications/:id/read` | candidate | Mark as read |

### Users (Admin)

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/users` | admin | All users |
| `POST` | `/api/users` | admin | Create recruiter |
| `PUT` | `/api/users/:id` | admin | Update recruiter |
| `PATCH` | `/api/users/:id/status` | admin | Activate/deactivate recruiter |
| `PUT` | `/api/users/candidate/:id` | admin | Update candidate |
| `PATCH` | `/api/users/candidate/:id/status` | admin | Activate/deactivate candidate |

---

## ML Pipeline Design

### Training Pipeline (`ml/train.py`)

```mermaid
flowchart LR
    CSV["dataset.csv\n2100 rows"] --> FE["Feature Engineering\ncombined_text\nedu_rank\nskill_scores"]
    FE --> RC["Role Classifier\nTF-IDF 5000 features\nRF 200 trees\n99.3% accuracy"]
    FE --> SC["Shortlist Classifiers\n1 per role\nTF-IDF 3000 features\nRF 100 trees"]
    RC --> PKL1["role_classifier.pkl"]
    SC --> PKL2["shortlist_models.pkl"]
    RC --> META["metadata.json"]
```

**Feature construction** (`build_features`): concatenates Skills, Job_Description, Degree_Field, Degree_Level, Previous_Job_Titles, and Certifications into a single `combined_text` string, then lowercases and strips non-alphanumeric characters.

**Role classifier**: a scikit-learn `Pipeline` of `TfidfVectorizer(max_features=5000, ngram_range=(1,2))` → `RandomForestClassifier(n_estimators=200, class_weight='balanced')`. Trained on all 2100 rows, 80/20 split, 5-fold CV.

**Shortlisting classifiers**: one per role. The shortlisting label is derived from a composite score:

```
composite = skill_score × 0.5 + (experience / max_experience) × 0.3 + (edu_rank / 3) × 0.2
shortlisted = composite >= 55th percentile
```

Each role model is a `TfidfVectorizer(3000) → RandomForestClassifier(100)` pipeline.

### Inference Pipeline (`ml/app.py`)

```mermaid
flowchart TD
    Input["resume_text\njob_title\nrequired_skills"] --> Clean["clean_text()\nlowercase, strip special chars"]
    Clean --> RoleClf["role_classifier\npredict_proba()"]
    RoleClf --> PredRole["predicted_role\nconfidence"]
    PredRole --> ModelSel{"job_title in\nshortlist_models?"}
    ModelSel -- Yes --> UseJobTitle["use job_title model"]
    ModelSel -- No --> UsePredRole["use predicted_role model"]
    UseJobTitle --> SLModel["shortlist_model\npredict() + predict_proba()"]
    UsePredRole --> SLModel
    SLModel --> Output["shortlisted bool\nmatch_score\nmatched_skills\nextracted_skills"]
```

**`/screen-batch`** iterates over the input array and applies the same inference pipeline to each item, returning one result per input. Empty resume texts after cleaning return `shortlisted=false, match_score=0` immediately.

---

## Key Algorithms

### Job Matching (Candidate-Side, `routes/candidates.js`)

Used for the "Matching Jobs" page — pure in-process computation, no ML involved:

1. Fetch all `open` jobs from the database.
2. Split candidate `skills` and job `required_skills` on commas, lowercase and trim.
3. Compute `matchedSkills = intersection(candidateSkills, requiredSkills)`.
4. Compute `matchScore = round((matchedSkills.length / requiredSkills.length) * 100)`.
5. Filter: keep only jobs where `matchedSkills.length > 0` AND `candidateEduRank >= jobEduRank`.
6. Sort descending by `matchScore`.

Education rank mapping: `high_school=1, diploma=2, bachelor=3, master=4, phd=5`.

### Auto-Apply on Upload (`routes/resume.js`)

Triggered immediately after a successful CV upload when `resume_text.length > 0`:

1. Fetch all open jobs with `deadline >= CURDATE()`.
2. Build a batch payload: `[{ id: job.id, job_title, required_skills, resume_text }]`.
3. POST to `ML_API/screen-batch`.
4. For each result where `match_score >= 30`:
   - Skip if candidate already has an application for that job.
   - Insert `applications` row with `auto_applied=1`.
   - Insert `notifications` row of type `auto_applied`.
   - Insert `screening_logs` row with action `auto_applied`.
   - Fire-and-forget `sendAutoApplyEmail`.
5. If ML service is unavailable, log the error and return upload success anyway.

### Deadline-Triggered Batch Screening (`jobs/deadlineChecker.js`)

Runs every 60 minutes:

1. Query: `open` jobs where `deadline < NOW()` AND at least one `pending` application exists.
2. For each such job, call `screenJob(job)`:
   a. Fetch all `pending` applications with non-null `resume_text`.
   b. POST batch to `ML_API/screen-batch`.
   c. For each result:
      - Update `applications.status` to `shortlisted` or `not_shortlisted`, set `screened_at=NOW()`.
      - Upsert `resume_features` with `matched_skills` and `match_confidence`.
      - Insert `screening_logs` entry.
      - Insert `notifications` entry.
      - Fire-and-forget `sendShortlistEmail`.
   d. Set `jobs.status = 'closed'`.
3. Errors for individual jobs are caught and logged; remaining jobs continue processing.

### Profile Completeness Score

Computed client-side on the candidate dashboard:

```
score = (present / 5) × 100
```

Where the five items are: `full_name`, `education`, `skills`, `resume_path`, `experience > 0`.

---

## Security Design

### Authentication

- All non-public endpoints require `Authorization: Bearer <JWT>`.
- JWTs are signed with `process.env.JWT_SECRET` using HS256.
- Token expiry is configured via `process.env.JWT_EXPIRES_IN`.
- Expired tokens return HTTP 401 with a "Session expired" message.
- Invalid/tampered tokens return HTTP 401 with "Invalid token".

### Role-Based Access Control (RBAC)

Three roles with distinct capabilities:

| Capability | admin | recruiter | candidate |
|---|:---:|:---:|:---:|
| Manage all users | ✓ | | |
| Post / edit / delete jobs | ✓ | own only | |
| View all applications | ✓ | own jobs only | |
| Upload CV / apply | | | ✓ |
| View own applications | | | ✓ |
| View notifications | | | ✓ |

Ownership enforcement: recruiter routes check `jobs.created_by = req.user.id` before allowing edit/delete. Violation returns HTTP 403.

### Password Security

- Passwords are hashed with `bcryptjs` at cost factor 10 (minimum).
- Password changes require the current password to be verified before the new hash is stored.
- Deactivated accounts (`is_active = 0`) are rejected at login with HTTP 401.

### Input Validation

- File uploads: multer enforces `.pdf/.doc/.docx` extension and 5 MB size limit.
- Job creation: title, description, required_skills, and deadline are required; missing fields return HTTP 400.
- Duplicate detection: unique constraints on `candidates.email`, `users.email`, and `applications(candidate_id, job_id)` prevent duplicates at the database level; the API returns HTTP 409 on conflict.

### CORS

The Express server allows origins `localhost:5173`, `localhost:5174`, and `localhost:5175` with `credentials: true`. The ML service uses `flask-cors` with default permissive settings (internal service only, not exposed to the internet).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Invalid credentials always return 401

*For any* combination of email and password that does not match a valid active account, the Auth_Service SHALL return HTTP 401.

**Validates: Requirements 1.2**

---

### Property 2: Role mismatch always returns 403

*For any* protected endpoint that requires role R, a valid JWT token carrying a different role SHALL always receive HTTP 403.

**Validates: Requirements 1.5**

---

### Property 3: Candidate registration round-trip

*For any* valid registration payload with a unique email, registering and then logging in with the same credentials SHALL succeed and return a token with role `candidate`.

**Validates: Requirements 2.1, 2.3**

---

### Property 4: Profile update round-trip

*For any* candidate profile update containing full name, phone, gender, address, education, skills, and experience, reading the profile back after the update SHALL return the same values that were written.

**Validates: Requirements 2.4**

---

### Property 5: Job creation always produces status `open`

*For any* valid job posting payload submitted by a recruiter, the created job SHALL have `status = 'open'` regardless of the other field values.

**Validates: Requirements 3.1**

---

### Property 6: Job ownership enforcement

*For any* job owned by recruiter A, any edit or delete request made with a JWT belonging to recruiter B SHALL return HTTP 403.

**Validates: Requirements 3.5**

---

### Property 7: Job deletion cascades completely

*For any* job that has associated applications, resume_features, and screening_logs, deleting the job SHALL result in zero remaining records in those tables referencing that job.

**Validates: Requirements 3.6**

---

### Property 8: Matching jobs satisfy skill and education filters

*For any* candidate profile and set of open jobs, the matching jobs endpoint SHALL return only jobs where at least one required skill appears in the candidate's skills list AND the job's required education rank does not exceed the candidate's education rank.

**Validates: Requirements 4.1**

---

### Property 9: Match score formula correctness

*For any* candidate/job pair returned by the matching endpoint, the `matchScore` SHALL equal `round((|matched_skills| / |required_skills|) × 100)`.

**Validates: Requirements 4.2**

---

### Property 10: Matching jobs are sorted descending by match score

*For any* response from the matching jobs endpoint, the list SHALL be ordered such that `matchScore[i] >= matchScore[i+1]` for all consecutive pairs.

**Validates: Requirements 4.3**

---

### Property 11: CV upload file validation

*For any* file upload attempt, the Resume_Service SHALL accept the file if and only if its extension is `.pdf`, `.doc`, or `.docx` AND its size is at most 5 MB; all other files SHALL be rejected with HTTP 400.

**Validates: Requirements 5.1, 5.2**

---

### Property 12: CV replacement is idempotent

*For any* candidate who uploads two CVs sequentially, after the second upload the candidate record SHALL contain only the second `resume_path` and `resume_text`, and the first file SHALL no longer exist on disk.

**Validates: Requirements 5.4**

---

### Property 13: Pending applications inherit new resume text

*For any* candidate with one or more pending applications, uploading a new CV SHALL update the `resume_text` field of every pending application to match the newly extracted text.

**Validates: Requirements 5.5**

---

### Property 14: Auto-apply threshold enforcement

*For any* ML response where `match_score >= 30` for a job the candidate has not yet applied to, the Resume_Service SHALL create an application with `auto_applied = 1`; for any response where `match_score < 30`, no application SHALL be created.

**Validates: Requirements 6.2**

---

### Property 15: Auto-apply audit completeness

*For any* application created via auto-apply, there SHALL exist exactly one `notifications` record of type `auto_applied` AND exactly one `screening_logs` record with action `auto_applied` referencing that application.

**Validates: Requirements 6.3, 6.5, 14.1**

---

### Property 16: Deadline screening selects correct jobs

*For any* database state, the Deadline_Checker's job selection query SHALL return exactly the set of jobs where `status = 'open'` AND `deadline < NOW()` AND at least one application has `status = 'pending'`.

**Validates: Requirements 8.2**

---

### Property 17: Screening status transition correctness

*For any* application processed by the Deadline_Checker, the application's `status` SHALL be set to `shortlisted` if and only if the ML_Service returned `shortlisted = true`, and to `not_shortlisted` otherwise; `screened_at` SHALL be set to a non-null timestamp in both cases.

**Validates: Requirements 8.4, 8.5**

---

### Property 18: Job closed after screening

*For any* job processed by the Deadline_Checker to completion, the job's `status` SHALL be `closed` after all its pending applications have been screened.

**Validates: Requirements 8.6**

---

### Property 19: ML batch output completeness

*For any* `/screen-batch` request containing N application objects, the response SHALL contain exactly N result objects, one for each input `id`.

**Validates: Requirements 10.2**

---

### Property 20: ML prediction determinism

*For any* resume text, calling `/predict` twice with the same input SHALL return the same `predicted_role` and `shortlisted` decision.

**Validates: Requirements 10.6**

---

### Property 21: Profile completeness score formula

*For any* candidate profile, the completeness score SHALL equal `(count of present items / 5) × 100`, where the five items are: full_name, education, skills, resume_path, and experience > 0.

**Validates: Requirements 13.1**

---

### Property 22: Screening log audit trail completeness

*For any* application that transitions from `pending` to `shortlisted` or `not_shortlisted` via the Deadline_Checker, there SHALL exist a `screening_logs` entry with the corresponding action (`shortlisted` or `rejected`), a note containing the match score and predicted role, and a non-null `created_at` timestamp.

**Validates: Requirements 14.2, 14.3, 14.4**

---

## Error Handling

| Scenario | Behaviour |
|---|---|
| ML service unavailable during CV upload | Upload succeeds; auto-screening error is logged to console; `auto_applied` array in response is empty |
| ML service unavailable during deadline screening | Error is logged per job; remaining jobs continue processing; job status is NOT set to `closed` |
| Email delivery failure | Error is logged; caller is not notified; processing continues |
| Duplicate application | HTTP 409 returned; no record created |
| Expired JWT | HTTP 401 with "Session expired" message |
| File type/size violation | HTTP 400 with descriptive message from multer |
| Missing required job fields | HTTP 400 listing the missing fields |
| Unauthorised ownership access | HTTP 403 |

---

## Testing Strategy

### Unit Tests

Focus on pure functions and isolated logic:

- `clean_text()` in `ml/app.py` — verify lowercasing, special character removal, whitespace normalisation
- `extract_skills()` — verify skill extraction against known skill lists
- `build_features()` in `ml/train.py` — verify feature concatenation
- Job matching algorithm in `routes/candidates.js` — verify skill intersection, education rank comparison, sort order
- Profile completeness score calculation
- Auth middleware — verify token validation, role checking, error responses

### Property-Based Tests

Use [fast-check](https://github.com/dubzzz/fast-check) for Node.js/TypeScript tests and [Hypothesis](https://hypothesis.readthedocs.io/) for Python ML tests.

Each property test runs a minimum of **100 iterations**.

Tag format: `Feature: resume-screening-system, Property {N}: {property_text}`

Properties to implement as PBT:

- **Property 2** — role mismatch → 403 (generate random role/endpoint pairs)
- **Property 8** — matching jobs filter (generate random candidate profiles and job sets)
- **Property 9** — match score formula (generate random skill sets)
- **Property 10** — sort order (generate random job lists)
- **Property 11** — file validation (generate random file extensions and sizes)
- **Property 14** — auto-apply threshold (generate random ML scores)
- **Property 19** — ML batch completeness (generate random batch sizes)
- **Property 20** — ML prediction determinism (generate random resume texts via Hypothesis)
- **Property 21** — profile completeness formula (generate random combinations of the 5 items)

### Integration Tests

Test the full request/response cycle with a real database (test schema) and mocked ML service:

- Login flow for all three roles
- CV upload → auto-apply → notification creation
- Deadline checker → status transitions → notification creation
- Job delete cascade

### Smoke Tests

Run once against a live environment:

- `GET /api/health` returns 200
- `GET http://localhost:5001/health` returns 200 with accuracy, cv_mean, roles, n_estimators
- All three roles can log in successfully
- Each of the four job types can be created
