# Requirements Document

## Introduction

The Resume Screening System (RSS) is a web-based recruitment platform that automates the end-to-end hiring pipeline. Recruiters post job listings with requirements and a deadline. Candidates register, build a profile, and upload a CV. On upload, the system automatically matches the CV against open jobs and applies the candidate where the match score meets the threshold. After the application deadline passes, a scheduled job triggers the ML screening service, which classifies each pending application as shortlisted or not shortlisted using a Random Forest model. Candidates are notified by email and in-app notification of the outcome. An Admin manages all users and system settings. The stack is React (frontend), Node.js/Express (backend API), MySQL (database), and Python/Flask (ML service).

---

## Glossary

- **System**: The Resume Screening System (RSS) as a whole.
- **Auth_Service**: The Node.js/Express authentication module responsible for issuing and validating JWT tokens.
- **Job_Service**: The Node.js/Express module responsible for creating, updating, and retrieving job postings.
- **Application_Service**: The Node.js/Express module responsible for managing candidate applications.
- **Resume_Service**: The Node.js/Express module responsible for CV file upload, text extraction, and auto-apply logic.
- **ML_Service**: The Python/Flask microservice that classifies resumes using a Random Forest model.
- **Deadline_Checker**: The scheduled Node.js job that runs every hour to detect expired job deadlines and trigger batch AI screening.
- **Notification_Service**: The module responsible for creating in-app notifications and sending emails via Nodemailer.
- **Admin**: A user with the `admin` role who manages users and system configuration.
- **Recruiter**: A user with the `recruiter` role who posts and manages job listings.
- **Candidate**: A user with the `candidate` role who applies for jobs.
- **CV**: A candidate's curriculum vitae file (PDF, DOC, or DOCX format, maximum 5 MB).
- **Match_Score**: A numeric percentage (0–100) produced by the ML_Service representing how well a CV matches a job.
- **Shortlisted**: An application status indicating the candidate passed AI screening for a job.
- **Not_Shortlisted**: An application status indicating the candidate did not pass AI screening for a job.
- **Auto_Apply**: The process by which the Resume_Service automatically submits an application on behalf of a candidate when the CV match score is ≥ 30%.
- **Screening_Log**: An audit record of every automated or manual action taken on an application.

---

## Requirements

### Requirement 1: User Authentication

**User Story:** As a user (Admin, Recruiter, or Candidate), I want to log in with my email, password, and role, so that I can access the features appropriate to my role.

#### Acceptance Criteria

1. WHEN a user submits valid credentials and a valid role, THE Auth_Service SHALL return a signed JWT token and a user profile object.
2. WHEN a user submits an incorrect password or an email that does not exist, THE Auth_Service SHALL return an HTTP 401 response with an error message.
3. WHEN a user account has `is_active = 0`, THE Auth_Service SHALL return an HTTP 401 response indicating the account is deactivated.
4. WHEN a request is made to a protected endpoint without a valid JWT token, THE Auth_Service SHALL return an HTTP 401 response.
5. WHEN a request is made to a protected endpoint with a JWT token belonging to an insufficient role, THE Auth_Service SHALL return an HTTP 403 response.
6. THE Auth_Service SHALL support exactly three roles: `admin`, `recruiter`, and `candidate`.

---

### Requirement 2: Candidate Self-Registration

**User Story:** As a prospective candidate, I want to register a new account with my personal and professional details, so that I can apply for jobs on the platform.

#### Acceptance Criteria

1. WHEN a candidate submits a registration form with a unique email, full name, and password, THE System SHALL create a new candidate account and return HTTP 201.
2. WHEN a candidate submits a registration form with an email that already exists, THE System SHALL return an HTTP 409 response with a duplicate-email error message.
3. THE System SHALL store candidate passwords as bcrypt hashes with a minimum cost factor of 10.
4. WHEN a candidate updates their profile, THE System SHALL persist changes to full name, phone, gender, address, education level, skills, and years of experience.
5. WHEN a candidate changes their password, THE System SHALL verify the current password before applying the new password hash.

---

### Requirement 3: Job Posting by Recruiter

**User Story:** As a recruiter, I want to post a new job listing with requirements and a deadline, so that candidates can discover and apply for the position.

#### Acceptance Criteria

1. WHEN a recruiter submits a job posting with a title, description, required skills, and a future deadline, THE Job_Service SHALL persist the job with status `open` and return HTTP 201.
2. WHEN a recruiter submits a job posting with a missing title, description, required skills, or deadline, THE Job_Service SHALL return an HTTP 400 response listing the missing fields.
3. WHEN a recruiter submits a deadline that is not a future date, THE Job_Service SHALL return an HTTP 400 response with a deadline validation error.
4. WHEN a recruiter requests to edit a job they own, THE Job_Service SHALL update the job's fields and persist the changes.
5. WHEN a recruiter attempts to edit or delete a job they do not own, THE Job_Service SHALL return an HTTP 403 response.
6. WHEN a recruiter deletes a job, THE Job_Service SHALL cascade-delete all associated applications, resume features, and screening logs.
7. THE Job_Service SHALL support four job types: `full_time`, `part_time`, `contract`, and `internship`.

---

### Requirement 4: Job Discovery by Candidate

**User Story:** As a candidate, I want to see job listings that match my profile, so that I can quickly identify relevant opportunities.

#### Acceptance Criteria

1. WHEN a candidate requests their matching jobs, THE System SHALL return only jobs with status `open` whose required skills overlap with the candidate's registered skills and whose required education level does not exceed the candidate's education level.
2. THE System SHALL include a `matchScore` percentage in each returned job, calculated as the ratio of matched skills to total required skills multiplied by 100.
3. THE System SHALL sort matching jobs in descending order of `matchScore`.
4. WHEN a candidate searches by keyword, THE System SHALL filter the displayed jobs to those whose title contains the search term (case-insensitive).
5. THE System SHALL display the application deadline and a live countdown timer for each job listing.

---

### Requirement 5: CV Upload and Text Extraction

**User Story:** As a candidate, I want to upload my CV, so that the system can extract its content and use it for AI-based screening.

#### Acceptance Criteria

1. WHEN a candidate uploads a file, THE Resume_Service SHALL accept only files with extensions `.pdf`, `.doc`, or `.docx` and a size of at most 5 MB.
2. WHEN a candidate uploads a file that violates the type or size constraint, THE Resume_Service SHALL return an HTTP 400 response with a descriptive error message.
3. WHEN a candidate uploads a PDF CV, THE Resume_Service SHALL extract the plain text content and store it in the `resume_text` field of the candidate record.
4. WHEN a candidate uploads a new CV, THE Resume_Service SHALL delete the previously stored CV file from disk and replace the `resume_path` and `resume_text` fields.
5. WHEN a candidate uploads a CV, THE Resume_Service SHALL update the `resume_text` field of all existing pending applications for that candidate.

---

### Requirement 6: Auto-Apply on CV Upload

**User Story:** As a candidate, I want to be automatically applied to matching open jobs when I upload my CV, so that I do not miss relevant opportunities.

#### Acceptance Criteria

1. WHEN a candidate uploads a CV with extractable text, THE Resume_Service SHALL call the ML_Service `/screen-batch` endpoint with all currently open jobs whose deadline has not passed.
2. WHEN the ML_Service returns a `match_score` of at least 30 for a job, THE Resume_Service SHALL create an application record with `auto_applied = 1` for that job, provided the candidate has not already applied.
3. WHEN an auto-apply application is created, THE Resume_Service SHALL create an in-app notification of type `auto_applied` for the candidate.
4. WHEN an auto-apply application is created, THE Resume_Service SHALL send an auto-apply email to the candidate containing the job title, location, and match score.
5. WHEN an auto-apply application is created, THE Resume_Service SHALL insert a screening log entry with action `auto_applied`.
6. IF the ML_Service is unavailable during CV upload, THEN THE Resume_Service SHALL complete the upload successfully and log the auto-screening error without returning an error to the candidate.

---

### Requirement 7: Manual Job Application by Candidate

**User Story:** As a candidate, I want to manually apply for a job I am interested in, so that I can express direct intent to the recruiter.

#### Acceptance Criteria

1. WHEN a candidate applies for a job and has an uploaded CV, THE Application_Service SHALL create an application record with status `pending` and return HTTP 201.
2. WHEN a candidate applies for a job they have already applied to, THE Application_Service SHALL return an HTTP 409 response with a duplicate-application error message.
3. WHEN a candidate attempts to apply for a job without an uploaded CV, THE System SHALL prompt the candidate to upload a CV before proceeding.
4. WHEN a candidate requests their applications, THE Application_Service SHALL return all applications for that candidate including job title, location, deadline, and current status.

---

### Requirement 8: Deadline-Triggered AI Screening

**User Story:** As a recruiter, I want the system to automatically screen all pending applications after the job deadline, so that I receive a shortlist without manual effort.

#### Acceptance Criteria

1. THE Deadline_Checker SHALL execute the deadline check procedure at intervals of no more than 60 minutes.
2. WHEN the Deadline_Checker runs, THE Deadline_Checker SHALL identify all jobs with status `open` whose deadline has passed and that have at least one application with status `pending`.
3. WHEN a job is identified for screening, THE Deadline_Checker SHALL send all pending applications for that job to the ML_Service `/screen-batch` endpoint in a single batch request.
4. WHEN the ML_Service returns `shortlisted = true` for an application, THE Deadline_Checker SHALL update the application status to `shortlisted` and set `screened_at` to the current timestamp.
5. WHEN the ML_Service returns `shortlisted = false` for an application, THE Deadline_Checker SHALL update the application status to `not_shortlisted` and set `screened_at` to the current timestamp.
6. WHEN screening of a job is complete, THE Deadline_Checker SHALL update the job status to `closed`.
7. WHEN screening of a job fails due to an ML_Service error, THE Deadline_Checker SHALL log the error and continue processing remaining jobs without halting.

---

### Requirement 9: Post-Screening Candidate Notifications

**User Story:** As a candidate, I want to receive an email and an in-app notification after AI screening, so that I know whether I have been shortlisted.

#### Acceptance Criteria

1. WHEN an application is set to `shortlisted`, THE Notification_Service SHALL create an in-app notification of type `shortlisted` with a congratulatory message for the candidate.
2. WHEN an application is set to `not_shortlisted`, THE Notification_Service SHALL create an in-app notification of type `not_shortlisted` with an informational message for the candidate.
3. WHEN an application status changes from `pending`, THE Notification_Service SHALL send a screening-result email to the candidate's registered email address.
4. WHEN a candidate requests their notifications, THE Application_Service SHALL return all notifications where the application status is not `pending`, ordered by `screened_at` descending.
5. IF the email delivery fails, THEN THE Notification_Service SHALL log the failure and continue processing remaining notifications without propagating the error.

---

### Requirement 10: ML Resume Classification Service

**User Story:** As the system, I want an ML service that classifies resumes against job requirements, so that shortlisting decisions are consistent and automated.

#### Acceptance Criteria

1. WHEN the ML_Service receives a `/predict` request with a non-empty `resume_text`, THE ML_Service SHALL return a predicted role, confidence score, shortlisting decision, match score, extracted skills, and matched skills.
2. WHEN the ML_Service receives a `/screen-batch` request with an array of applications, THE ML_Service SHALL return a result for every application in the input array.
3. WHEN the ML_Service receives a `resume_text` that is empty after text cleaning, THE ML_Service SHALL return `shortlisted = false` and `match_score = 0` for that application.
4. THE ML_Service SHALL use the job title provided in the request to select the role-specific shortlisting model when the title matches a known role; otherwise THE ML_Service SHALL fall back to the predicted role.
5. WHEN the ML_Service receives a `/health` request, THE ML_Service SHALL return HTTP 200 with model metadata including accuracy, cross-validation mean, supported roles, and number of estimators.
6. THE ML_Service SHALL expose a round-trip property: for any resume text that produces a predicted role, re-submitting the same text SHALL produce the same predicted role and shortlisting decision.

---

### Requirement 11: Recruiter Application Review

**User Story:** As a recruiter, I want to view all applications for my jobs including AI screening results, so that I can make informed hiring decisions.

#### Acceptance Criteria

1. WHEN a recruiter requests applications, THE Application_Service SHALL return only applications for jobs created by that recruiter.
2. THE Application_Service SHALL include candidate full name, email, phone, job title, application status, match score, and matched skills in each application record.
3. WHEN an Admin requests applications, THE Application_Service SHALL return applications for all jobs regardless of creator.

---

### Requirement 12: Admin User Management

**User Story:** As an admin, I want to manage all recruiter and candidate accounts, so that I can maintain the integrity of the platform.

#### Acceptance Criteria

1. WHEN an Admin requests the user list, THE System SHALL return all recruiters and candidates with their profile details and account status.
2. WHEN an Admin deactivates a user account, THE System SHALL set `is_active = 0` for that user, preventing future logins.
3. WHEN an Admin reactivates a user account, THE System SHALL set `is_active = 1` for that user, restoring login access.
4. WHEN an Admin edits a recruiter profile, THE System SHALL update the recruiter's full name, email, phone, and department.
5. WHEN an Admin edits a candidate profile, THE System SHALL update the candidate's full name, email, phone, gender, and address.
6. WHEN an Admin creates a new recruiter account, THE System SHALL hash the password and store the account with role `recruiter`.

---

### Requirement 13: Candidate Profile Completeness

**User Story:** As a candidate, I want to see how complete my profile is, so that I know what information to add to improve my chances.

#### Acceptance Criteria

1. THE System SHALL calculate a profile completeness score as the percentage of the following five items that are present: full name, education level, skills list, uploaded CV, and years of experience greater than zero.
2. WHEN a candidate views their dashboard, THE System SHALL display the profile completeness score and indicate which items are complete or incomplete.

---

### Requirement 14: Audit Trail via Screening Logs

**User Story:** As an admin or recruiter, I want every automated action on an application to be recorded, so that the screening process is auditable.

#### Acceptance Criteria

1. WHEN an application is auto-applied, THE System SHALL insert a screening log entry with action `auto_applied` and a note containing the match score.
2. WHEN an application is shortlisted by the Deadline_Checker, THE System SHALL insert a screening log entry with action `shortlisted` and a note containing the match score and predicted role.
3. WHEN an application is rejected by the Deadline_Checker, THE System SHALL insert a screening log entry with action `rejected` and a note containing the match score and predicted role.
4. THE System SHALL store each screening log entry with a timestamp of when the action occurred.
