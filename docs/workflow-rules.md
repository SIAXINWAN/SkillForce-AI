# Workflow Rules (M1–M5)

**Status:** Draft  
**Scope:** Module 1 (Authentication & Profiles) through Module 5 (Progress Logs, Review & Portfolio)  
**Owners:** All dev teams — M1–M3 sections are placeholders for your teams to complete. M4–M5 sections are implemented and verified.

---

## M1 — Authentication & Profiles

*To be completed by the M1 team.*

### Authentication Flow

| Rule | Description |
|------|-------------|
| Login | `POST /auth/login` returns bearer token |
| Register | `POST /auth/register` creates user + token |
| Logout | `POST /auth/logout` revokes current token |
| Profile | `GET /auth/me` returns current user with profile |

### Company Profile

| Field | Rules |
|-------|-------|
| company_name | Required |
| industry | Optional |
| address | Optional |
| phone | Optional |
| website | Must be valid URL |
| description | Optional |

### Student Profile

| Field | Rules |
|-------|-------|
| phone | Optional |
| institution | Optional |
| programme | Optional |
| graduation_year | 1900–2200 |
| bio | Optional |
| skills | JSON array of strings |

---

## M2 — Jobs & Applications

*To be completed by the M2 team.*

### Job Lifecycle

| Status | Meaning | Next Possible Status |
|--------|---------|----------------------|
| draft | Job created but not published | open |
| open | Job is open for applications | closed |
| closed | Job is closed | — |

### Application Lifecycle

| Status | Meaning | Next Possible Status |
|--------|---------|----------------------|
| pending | Application submitted | shortlisted |
| shortlisted | Shortlisted for interview | interviewing |
| interviewing | In interview process | hired / rejected / hold_kiv |
| hold_kiv | On hold | hiring / rejected |
| hired | Hired — creates worker record | final |
| rejected | Rejected | final |

**Rules:**
- Changing status to `hired` automatically creates a worker record (one worker per company + student)
- `company_notes` is only visible to company users (never to students)
- `job_match_percent` is `null` until the student completes all required assessment modules

---

## M3 — AI Visual Assessment

*To be completed by the M3 team.*

### Scoring Rules (calculated by backend, never by browser)

| Metric | Calculation |
|--------|-------------|
| `prediction_confidence` | Average confidence of all frames |
| `skillcam_score` | % of frames with confidence >= `frame_pass_confidence` (80) |
| `passed` | `skillcam_score` >= module `pass_threshold` |
| `job_match_percent` | Weighted average (by `weight`) of `skillcam_score` over all job modules. `null` until every `is_required` module has a result. Missing optional modules count as 0 |

**Rule:** A retake overwrites the previous result and recalculates `job_match_percent`.

---

## M4 — Workforce & Client Orders

### Worker Lifecycle

| Status | Meaning | Can Be Assigned? | Can Transition To |
|--------|---------|------------------|-------------------|
| active | Worker is active | Yes | inactive |
| inactive | Worker is terminated | No | active (reactivate) |

| Availability | Meaning | Can Be Assigned? |
|--------------|---------|------------------|
| available | Worker is available | Yes |
| busy | Worker is working but can take more | Yes |
| unavailable | Worker cannot be assigned | No |

**Rules:**
- Company sets `status` and `availability` manually — never automatic
- `PATCH /company/workers/{id}` accepts `status` and/or `availability`
- Terminating a worker sets `status: inactive` AND `availability: unavailable`
- Reactivating a worker sets `status: active` AND `availability: available`
- Confirmation modal required for both terminate and reactivate (type "confirm")

---

### Order Lifecycle

| Status | Meaning | Can Create Assignment? | Can Cancel? | Can Delete? |
|--------|---------|------------------------|-------------|-------------|
| new | Order created, no assignments yet | Yes | Yes | No |
| in_progress | Has active assignments | Yes | Yes (if no submitted work) | No |
| completed | All assignments approved | No | No | No |
| cancelled | Order cancelled | No | No | Yes |

**Rules:**
- Cancel: blocked if any assignment is `submitted`, `approved`, or `needs_correction`. Cancels all cancellable assignments.
- Delete: only allowed when order status is `cancelled`.
- Edit: blocked when order status is `cancelled`.
- `status` field in update body is ignored — status is derived from assignments automatically.

---

### Assignment Lifecycle

| Status | Meaning | Can Edit? | Can Cancel? | Can Submit? |
|--------|---------|-----------|-------------|-------------|
| assigned | Assignment created, not started | Yes | Yes | No |
| in_progress | Worker started work | Yes | Yes | No |
| submitted | Worker submitted work | No | No | No |
| needs_correction | Company requested correction | Yes | Yes | No |
| approved | Company approved work | No | No | No |
| cancelled | Assignment cancelled | No | No | No |

**Rules:**
- Create: blocked if order is `completed` or `cancelled`. Creates assignment with `status: assigned`, `progress_percent: 0`.
- Create on `completed` order: reopens order to `in_progress` first.
- Update: only when status is `assigned`, `in_progress`, or `needs_correction`. Worker can only change when status is `assigned`.
- Cancel: only when status is `assigned`, `in_progress`, or `needs_correction`.
- Delete: blocked if assignment was ever submitted (has `submitted_at`, reviews, or progress logs).
- Review: only when status is `submitted`. Approved → creates portfolio entry + sets assignment to `approved`. Correction requested → resets progress to 0, sets status to `needs_correction`.
- Auto-complete order: when all assignments on an order are `approved`, order status becomes `completed`.

---

## M5 — Tasks, Review & Portfolio

### Student Task Actions

| Action | Allowed When | Effect |
|--------|--------------|--------|
| Update progress | status is `assigned`, `in_progress`, or `needs_correction` | Updates progress_percent and student_notes |
| Submit work | status is `assigned`, `in_progress`, or `needs_correction` | status → `submitted`, progress_percent → 100, submitted_at → now |
| Add progress log | status is `assigned`, `in_progress`, or `needs_correction` | Creates progress log with files |

**Rules:**
- Once `submitted`, task cannot be edited again (progress locked at 100)
- Worker cannot submit if worker status is `inactive`
- Worker cannot add progress logs if worker status is `inactive`

---

### Review Rules (Company Side)

| Action | Allowed When | Effect |
|--------|--------------|--------|
| Approve | assignment status is `submitted` | assignment status → `approved` |
| Correction requested | assignment status is `submitted` | assignment status → `needs_correction`, progress_percent → 0 |

**Rules:**
- Company can only review `submitted` assignments
- Rating 1–5 required when approving
- Rating must be null when correction is requested

---

### Progress Logs

| Field | Rules |
|-------|-------|
| progress_percent | 0–100 |
| caption | Max 1000 characters |
| private_note | Max 2000 characters — company CANNOT see this |
| files | Max 5 files per log, max 5MB each, image/PDF only |

**Rules:**
- Cannot add progress log if assignment status is `submitted`, `approved`, `needs_correction`, or `cancelled`
- Cannot add progress log if worker status is `inactive`
- Student notes are private — company cannot see them

---

### Portfolio

| Field | Rules |
|-------|-------|
| title | From assignment title (if linked to an assignment) |
| description | From assignment details (if linked) |
| rating | From review rating (nullable) |
| feedback | From review feedback (nullable) |
| completed_at | From review timestamp (nullable) |

**Rules:**
- No longer auto-created when an assignment is approved
- Created manually by companies when issuing badges/certificates
- One portfolio entry per assignment (unique constraint on `order_assignment_id`)
- Student can view their own portfolio entries

---

### Pagination

- All list endpoints return 15 items per page
- Query parameter: `?page=2`

---

## M6 — Badges / Achievements

### Issuance Rules (Company Side)

| Rule | Description |
|------|-------------|
| Who can issue | Role `company` only, via `POST /company/badges` |
| Worker eligibility | `worker_id` must belong to the issuing company |
| Assignment (optional) | `assignment_id` must belong to the same worker; if provided, links the badge to a specific task |
| Badge type | `type: badge` requires `file_type: image` |
| Certificate type | `type: certificate` allows `file_type: image` or `pdf` |
| File size | Max 5 MB |
| File types | JPG, JPEG, PNG, PDF |
| Verification hash | Auto-generated unique 32-char string on creation |
| Issued at | Set to `now()` on creation |

### Public Verification

| Rule | Description |
|------|-------------|
| No auth | `GET /api/badges/{hash}/verify` requires no authentication |
| Result | Returns full achievement object including company, student, assignment |
| Public portfolio | `GET /api/public/portfolio/{student_id}` lists all achievements for a student (no auth) |
| Public detail | `GET /api/public/portfolio/{student_id}/{badge_id}` returns a single achievement (no auth) |
| Public download | `GET /api/public/portfolio/{student_id}/{badge_id}/download` serves the badge file (no auth) |

### Portfolio vs Achievements

- Portfolio entries are **no longer** auto-created when an assignment is approved
- Achievements are the single source of truth for badges/certificates issued by companies
- A student's public portfolio is their collection of issued achievements
- Companies issue badges directly; the badge record links back to the optional assignment/task

---

**Document Status:** M1–M3 sections are placeholders. M4–M6 sections reflect the current implementation. Update as business rules evolve.
