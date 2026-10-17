# SkillForce AI — API Reference

Base URL: `http://127.0.0.1:8000/api`
Status: **Done** = implemented and tested | **Planned** = contract only (may change slightly, Tech Lead will update this file before backend is ready)

## 1. Conventions

- Headers: `Accept: application/json`, and `Authorization: Bearer <token>` after login
- Frontend always uses `src/api/client.js` (adds both headers automatically)
- URLs are lowercase, plural. Methods: GET read, POST create, PUT full update, PATCH partial update, DELETE remove
- IDs in URLs are numbers. Dates are `YYYY-MM-DD`, datetimes are ISO 8601 strings
- Decimals (scores, percentages) are returned as numbers, e.g. `85.5`

### Success format

```json
{ "success": true, "message": "OK", "data": {} }
```

### List format (paginated, 10 per page, query `?page=2`)

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "items": [],
    "pagination": {
      "current_page": 1,
      "last_page": 3,
      "per_page": 10,
      "total": 25
    }
  }
}
```

### Error format

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": { "title": ["The title field is required."] }
}
```

`errors` is `null` unless it is a 422.

| Code      | Meaning                                                                |
| --------- | ---------------------------------------------------------------------- |
| 200 / 201 | OK / Created                                                           |
| 401       | Not logged in or token invalid (frontend auto redirects to /login)     |
| 403       | Logged in but wrong role or suspended account                          |
| 404       | Not found (also returned when the record belongs to someone else)      |
| 422       | Validation failed or business rule violated, show `message` / `errors` |

### Roles and URL groups

`/api/admin/...` superadmin | `/api/company/...` company | `/api/student/...` student | `/api/auth/...` public/any logged in

### Test accounts (password: `password`)

admin@skillforce.test, company@skillforce.test, student@skillforce.test, student2@skillforce.test

## 2. Auth (M1) — Done

| Method | URL            | Auth | Body                                                                                    | Notes                     |
| ------ | -------------- | ---- | --------------------------------------------------------------------------------------- | ------------------------- |
| POST   | /auth/register | none | name, email, password(min 8), role(student/company), company_name (required if company) | 201, returns user + token |
| POST   | /auth/login    | none | email, password                                                                         | 200, returns user + token |
| POST   | /auth/logout   | any  | -                                                                                       | revokes current token     |
| GET    | /auth/me       | any  | -                                                                                       | current user with profile |

Login response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": 3,
      "name": "Demo Student 1",
      "email": "student@skillforce.test",
      "role": "student",
      "status": "active",
      "student_profile": {}
    },
    "token": "1|abcdef..."
  }
}
```

## 3. Dev tools — Done (local environment only)

| Method | URL        | Auth       | Body                     | Notes                                                                 |
| ------ | ---------- | ---------- | ------------------------ | --------------------------------------------------------------------- |
| POST   | /dev/reset | superadmin | `{ "confirm": "RESET" }` | Resets database to seed data. All tokens become invalid, log in again |

## 4. Job vacancies (M2) — Done

Job object:

```json
{
  "id": 1,
  "title": "Junior Electrician",
  "description": "...",
  "requirements": "...",
  "location": "Demo City",
  "employment_type": "contract",
  "status": "open",
  "closing_date": "2026-12-31",
  "company": { "id": 2, "name": "Demo Electrical Sdn Bhd" },
  "assessment_modules": [
    {
      "id": 1,
      "name": "Safety Gloves Detection",
      "weight": 1,
      "is_required": true
    }
  ],
  "applications_count": 1,
  "created_at": "2026-10-17T03:20:00.000000Z"
}
```

`applications_count` only appears on company endpoints. `employment_type`: part_time | contract | full_time. `status`: draft | open | closed.

### Company

| Method | URL                         | Body / Query             | Notes                                                         |
| ------ | --------------------------- | ------------------------ | ------------------------------------------------------------- |
| GET    | /company/jobs               | `?search=&status=&page=` | Own jobs only, paginated                                      |
| POST   | /company/jobs               | see below                | 201                                                           |
| GET    | /company/jobs/{id}          | -                        | 404 if not own                                                |
| PUT    | /company/jobs/{id}          | same as POST (full body) | Omit `assessment_modules` to keep modules, send `[]` to clear |
| DELETE | /company/jobs/{id}          | -                        | 422 if the job already has applications (close it instead)    |
| GET    | /company/assessment-modules | -                        | Active modules catalogue for the job form                     |

POST/PUT body:

```json
{
  "title": "Wiring Assistant",
  "description": "Assist with wiring tasks.",
  "requirements": "Basic safety knowledge",
  "location": "Kuala Lumpur",
  "employment_type": "part_time",
  "status": "open",
  "closing_date": "2026-12-31",
  "assessment_modules": [
    { "assessment_module_id": 1, "weight": 2, "is_required": true }
  ]
}
```

Required: title, description, employment_type, status. `weight` 1-10 (default 1).

Assessment module (catalogue) object:

```json
{
  "id": 1,
  "name": "Safety Gloves Detection",
  "description": "...",
  "instruction": "Wear protective gloves...",
  "duration_seconds": 10,
  "pass_threshold": 70
}
```

### Student

| Method | URL                | Query                             | Notes                                                                  |
| ------ | ------------------ | --------------------------------- | ---------------------------------------------------------------------- |
| GET    | /student/jobs      | `?search=&employment_type=&page=` | Only open jobs not past closing date. Search matches title or location |
| GET    | /student/jobs/{id} | -                                 | 404 if not open                                                        |

## 5. Applications (M2) — Planned

| Method | URL                               | Body / Query                 | Notes                                                                                                                     |
| ------ | --------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| POST   | /student/jobs/{id}/apply          | `{ cover_note? }`            | 201, creates application (status pending). 422 if already applied                                                         |
| GET    | /student/applications             | `?page=`                     | My applications with job title, company, status, job_match_percent                                                        |
| GET    | /student/applications/{id}        | -                            | Detail including assessment results and which modules are still to do                                                     |
| GET    | /company/jobs/{id}/applications   | `?status=&page=`             | Candidates list: student name, status, job_match_percent, assessment summary                                              |
| GET    | /company/applications/{id}        | -                            | Candidate detail: profile, per-module results                                                                             |
| PATCH  | /company/applications/{id}/status | `{ status, company_notes? }` | status: pending, shortlisted, interviewing, hold_kiv, hired, rejected. Changing to `hired` creates a worker automatically |

Application object (planned):

```json
{
  "id": 1,
  "status": "pending",
  "cover_note": "...",
  "job_match_percent": 85.5,
  "company_notes": null,
  "job": {
    "id": 1,
    "title": "Junior Electrician",
    "company_name": "Demo Electrical Sdn Bhd"
  },
  "student": {
    "id": 3,
    "name": "Demo Student 1",
    "institution": "Demo TVET College",
    "programme": "Electrical Wiring",
    "skills": ["wiring"]
  },
  "created_at": "..."
}
```

## 6. Profiles and user management (M1) — Planned

| Method    | URL                      | Body                                                          | Notes                   |
| --------- | ------------------------ | ------------------------------------------------------------- | ----------------------- |
| GET / PUT | /student/profile         | phone, institution, programme, graduation_year, bio, skills[] | Own profile             |
| GET / PUT | /company/profile         | company_name, industry, address, phone, website, description  | Own profile             |
| GET       | /admin/users             | `?role=&status=&search=&page=`                                | All users               |
| PATCH     | /admin/users/{id}/status | `{ status: "active" \| "suspended" }`                         | Cannot suspend yourself |

## 7. AI assessment (M3) — Planned (Tech Lead builds this)

| Method              | URL                                           | Notes                                                                                                        |
| ------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| GET/POST/PUT/DELETE | /admin/ai-models                              | Upload Teachable Machine model files (multipart: name, target_label, model.json, metadata.json, weights.bin) |
| GET/POST/PUT/DELETE | /admin/assessment-modules                     | Link a module to an AI model, set instruction, duration, pass_threshold                                      |
| GET                 | /student/applications/{id}/assessment         | Modules the student must complete, with model file URLs                                                      |
| POST                | /student/applications/{id}/assessment-results | `{ assessment_module_id, prediction_confidence, skillcam_score, passed, raw_result? }`                       |

Three separate metrics, never interchangeable: `prediction_confidence` (model output), `skillcam_score` (whole-assessment score), `job_match_percent` (weighted over the job's modules).

## 8. Workforce and client orders (M4) — Planned

| Method         | URL                              | Body / Query                                                      | Notes                                                                               |
| -------------- | -------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| GET            | /company/workers                 | `?status=&availability=&page=`                                    | Hired students of this company                                                      |
| GET            | /company/workers/{id}            | -                                                                 | Worker detail with assignment history                                               |
| PATCH          | /company/workers/{id}            | `{ availability?, status? }`                                      | available / busy / unavailable; active / inactive                                   |
| GET/POST       | /company/orders                  | order fields                                                      | client_name, client_contact, title, description, location, scheduled_date, deadline |
| GET/PUT/DELETE | /company/orders/{id}             | -                                                                 | status: new, assigned, in_progress, completed, cancelled                            |
| POST           | /company/orders/{id}/assignments | `{ worker_id, title, details?, dispatch_date?, dispatch_notes? }` | Assign a worker                                                                     |
| GET            | /company/assignments             | `?status=&page=`                                                  | All assignments                                                                     |

## 9. Tasks, review and portfolio (M5) — Planned

| Method | URL                              | Body                                   | Notes                                                                                                            |
| ------ | -------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET    | /student/tasks                   | `?status=`                             | My assignments                                                                                                   |
| GET    | /student/tasks/{id}              | -                                      | Task detail with review history                                                                                  |
| PATCH  | /student/tasks/{id}/progress     | `{ progress_percent, student_notes? }` | 0-100                                                                                                            |
| POST   | /student/tasks/{id}/submit       | `{ student_notes? }`                   | status becomes `submitted`. Students can never approve                                                           |
| GET    | /company/reviews                 | `?page=`                               | Assignments in `submitted` status                                                                                |
| POST   | /company/assignments/{id}/review | `{ decision, feedback, rating? }`      | decision: approved / correction_requested. Rating 1-5 required when approved. Approved creates a portfolio entry |
| GET    | /student/portfolio               | `?page=`                               | My verified portfolio entries                                                                                    |
