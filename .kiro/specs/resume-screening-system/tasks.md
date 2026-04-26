# Implementation Plan: Resume Screening System — Verification & Gap Fixes

## Overview

The system is substantially built. These tasks focus on fixing the six identified bugs, closing design gaps, and adding property-based and unit tests to verify correctness properties. Each task targets a specific file and references the relevant requirement(s).

---

## Tasks

- [x] 1. Fix `GET /api/applications` to return all applications for admin
  - [x] 1.1 Update the query in `server/routes/applications.js` to conditionally omit the `WHERE j.created_by = ?` clause when `req.user.role === 'admin'`
    - Admin should receive applications for all jobs; recruiter should still see only their own jobs
    - _Requirements: 11.1, 11.3_

  - [ ]* 1.2 Write property test for role-scoped application visibility
    - **Property 2: Role mismatch always returns 403**
    - **Validates: Requirements 1.5**
    - Generate recruiter and admin tokens; assert recruiter response is a strict subset of admin response

- [x] 2. Fix manual apply to copy `resume_text` from the candidate record
  - [x] 2.1 Update `POST /api/applications` in `server/routes/applications.js` to fetch `resume_path` and `resume_text` from the `candidates` table and include them in the `INSERT` statement
    - Without this, manually-applied applications have no `resume_text` and will be skipped by the deadline checker's ML batch
    - _Requirements: 7.1, 8.3_

  - [ ]* 2.2 Write unit test for manual apply resume_text propagation
    - Insert a candidate with known `resume_text`, call `POST /api/applications`, then assert the created application row has the same `resume_text`
    - _Requirements: 7.1_

- [x] 3. Fix screening route to insert notifications after manual screening trigger
  - [x] 3.1 Update `POST /api/screening/run/:job_id` in `server/routes/screening.js` to insert a `notifications` row (type `shortlisted` or `not_shortlisted`) for each screened application, mirroring the logic already present in `server/jobs/deadlineChecker.js`
    - Also call `sendShortlistEmail` fire-and-forget for each result
    - _Requirements: 9.1, 9.2, 9.3_

  - [ ]* 3.2 Write unit test for manual screening notification creation
    - After calling the screening route, assert that `notifications` rows exist for each screened application with the correct `type` and `job_id`
    - _Requirements: 9.1, 9.2_

- [x] 4. Fix ML `/screen-batch` identifier mismatch between auto-apply and deadline checker
  - [x] 4.1 Audit `server/routes/resume.js` (auto-apply) and `server/jobs/deadlineChecker.js` (deadline checker): both already pass `id: job.id` / `id: a.id` (application id) as the batch item identifier — confirm the contract is consistent
    - In `resume.js` the payload uses `id: j.id` (job id) and the result is matched back via `openJobs.find(j => j.id === r.id)` — this is correct for auto-apply
    - In `deadlineChecker.js` the payload uses `id: a.id` (application id) and results are applied back via `r.id` — this is correct for deadline screening
    - The two flows use `id` for different purposes; document this in a comment in each file so future maintainers don't conflate them
    - _Requirements: 6.1, 8.3, 10.2_

  - [x] 4.2 Add a clarifying comment block at the top of the batch payload construction in both `server/routes/resume.js` and `server/jobs/deadlineChecker.js` explaining what `id` represents in each context
    - _Requirements: 6.1, 8.3_

  - [ ]* 4.3 Write property test for ML batch output completeness
    - **Property 19: ML batch output completeness**
    - **Validates: Requirements 10.2**
    - Generate random-length arrays of application objects, POST to `/screen-batch`, assert `results.length === input.length`

- [x] 5. Fix candidate stats endpoint to count notifications instead of non-pending applications
  - [x] 5.1 Update the `notified` query in `GET /api/candidates/stats` (`server/routes/candidates.js`) to count rows in the `notifications` table for the candidate rather than counting applications where `status != 'pending'`
    - Current: `SELECT COUNT(*) … FROM applications WHERE status != 'pending'`
    - Correct: `SELECT COUNT(*) … FROM notifications WHERE candidate_id = ?`
    - _Requirements: 9.4_

  - [ ]* 5.2 Write unit test for candidate stats notified count
    - Insert known notifications for a candidate, call `GET /api/candidates/stats`, assert `notified` equals the notification count
    - _Requirements: 9.4_

- [x] 6. Add server-side profile completeness score endpoint
  - [x] 6.1 Add `GET /api/candidates/me/completeness` in `server/routes/candidates.js` that fetches the candidate record and computes `score = (present / 5) * 100` where the five items are `full_name`, `education`, `skills`, `resume_path`, and `experience > 0`
    - Returns `{ score, items: { full_name, education, skills, resume_path, experience } }`
    - _Requirements: 13.1_

  - [x] 6.2 Update `client/src/pages/candidate/Dashboard.jsx` `ProfileStatus` component to call the new endpoint instead of reading from `localStorage` for the completeness calculation
    - The display logic (five items, progress ring) can remain client-side; only the data source changes
    - _Requirements: 13.1, 13.2_

  - [ ]* 6.3 Write property test for profile completeness score formula
    - **Property 21: Profile completeness score formula**
    - **Validates: Requirements 13.1**
    - Generate all 32 combinations of the five boolean items; for each, assert `score === (trueCount / 5) * 100`

- [x] 7. Checkpoint — core bug fixes complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Add property-based tests for auth and RBAC
  - [ ]* 8.1 Write property test for invalid credentials always returning 401
    - **Property 1: Invalid credentials always return 401**
    - **Validates: Requirements 1.2**
    - Generate random email/password pairs that do not match any seeded account; assert HTTP 401

  - [ ]* 8.2 Write property test for role mismatch always returning 403
    - **Property 2: Role mismatch always returns 403**
    - **Validates: Requirements 1.5**
    - Generate valid JWTs for each role; for each protected endpoint requiring a different role, assert HTTP 403

  - [ ]* 8.3 Write property test for candidate registration round-trip
    - **Property 3: Candidate registration round-trip**
    - **Validates: Requirements 2.1, 2.3**
    - Generate unique email + password pairs; register, then login; assert token role is `candidate`

- [ ] 9. Add property-based tests for job matching algorithm
  - [ ]* 9.1 Write property test for matching jobs skill and education filter
    - **Property 8: Matching jobs satisfy skill and education filters**
    - **Validates: Requirements 4.1**
    - Generate random candidate profiles and job sets; call `GET /api/candidates/jobs`; assert every returned job has at least one skill overlap and education rank ≤ candidate rank

  - [ ]* 9.2 Write property test for match score formula correctness
    - **Property 9: Match score formula correctness**
    - **Validates: Requirements 4.2**
    - Generate random skill sets; assert `matchScore === round((|matched| / |required|) * 100)` for every returned job

  - [ ]* 9.3 Write property test for matching jobs sort order
    - **Property 10: Matching jobs are sorted descending by match score**
    - **Validates: Requirements 4.3**
    - For any response, assert `matchScore[i] >= matchScore[i+1]` for all consecutive pairs

- [ ] 10. Add property-based tests for CV upload validation
  - [ ]* 10.1 Write property test for CV upload file validation
    - **Property 11: CV upload file validation**
    - **Validates: Requirements 5.1, 5.2**
    - Generate random file extensions and sizes; assert accept iff extension ∈ {.pdf, .doc, .docx} AND size ≤ 5 MB

  - [ ]* 10.2 Write property test for auto-apply threshold enforcement
    - **Property 14: Auto-apply threshold enforcement**
    - **Validates: Requirements 6.2**
    - Mock ML responses with random `match_score` values; assert application created iff `match_score >= 30` and candidate had not previously applied

- [ ] 11. Add property-based tests for ML service (Python / Hypothesis)
  - [ ]* 11.1 Write property test for ML batch output completeness
    - **Property 19: ML batch output completeness**
    - **Validates: Requirements 10.2**
    - Use Hypothesis to generate lists of 1–50 application dicts; POST to `/screen-batch`; assert `len(results) == len(input)`

  - [ ]* 11.2 Write property test for ML prediction determinism
    - **Property 20: ML prediction determinism**
    - **Validates: Requirements 10.6**
    - Use Hypothesis to generate arbitrary resume text strings; call `/predict` twice with the same input; assert `predicted_role` and `shortlisted` are identical both times

- [ ] 12. Add property-based test for profile completeness formula (server-side)
  - [ ]* 12.1 Write property test for profile completeness score formula
    - **Property 21: Profile completeness score formula**
    - **Validates: Requirements 13.1**
    - Generate all 32 combinations of the five profile items via fast-check; call `GET /api/candidates/me/completeness` with a seeded candidate for each; assert score matches formula

- [ ] 13. Add property-based tests for job ownership and cascade delete
  - [ ]* 13.1 Write property test for job ownership enforcement
    - **Property 6: Job ownership enforcement**
    - **Validates: Requirements 3.5**
    - Generate pairs of recruiter JWTs; for any job owned by recruiter A, assert recruiter B receives HTTP 403 on PUT/DELETE

  - [ ]* 13.2 Write property test for job deletion cascade
    - **Property 7: Job deletion cascades completely**
    - **Validates: Requirements 3.6**
    - Create a job with applications, resume_features, and screening_logs; delete the job; assert zero orphaned rows in all three tables

- [ ] 14. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Tasks 1–6 are bug fixes that must be completed before testing tasks
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) for Node.js and [Hypothesis](https://hypothesis.readthedocs.io/) for Python
- Each property test should run a minimum of 100 iterations
- Tag format for property tests: `Feature: resume-screening-system, Property {N}: {property_text}`
