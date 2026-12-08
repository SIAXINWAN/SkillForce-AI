# SkillForce AI — API Reference

Base URL: `http://127.0.0.1:8000/api`
Status: **Done** = implemented and tested | **Planned** = contract only (may change slightly, Tech Lead will update this
file before backend is ready)

## 1. Conventions

- Headers: `Accept: application/json`, and `Authorization: Bearer <token>` after login
- Frontend always uses `src/api/client.js` (adds both headers automatically)
- URLs are lowercase, plural. Methods: GET read, POST create, PUT full update, PATCH partial update, DELETE remove
- IDs in URLs are numbers. Dates are `YYYY-MM-DD`, datetimes are ISO 8601 strings
- Decimals (scores, percentages) are returned as numbers, e.g. `85.5`

### Success format

```json
{
  "success": true,
  "message": "OK",
  "data": {}
}
```

### List format (paginated, 15 per page, query `?page=2`)

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "items": [],
    "pagination": {
      "current_page": 1,
      "last_page": 3,
      "per_page": 15,
      "total": 45
    }
  }
}
```

### Error format

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": {
    "title": [
      "The title field is required."
    ]
  }
}
```

`errors` is `null` unless it is a 422.

| Code      | Meaning                                                                |
|-----------|------------------------------------------------------------------------|
| 200 / 201 | OK / Created                                                           |
| 401       | Not logged in or token invalid (frontend auto redirects to /login)     |
| 403       | Logged in but wrong role or suspended account                          |
| 404       | Not found (also returned when the record belongs to someone else)      |
| 422       | Validation failed or business rule violated, show `message` / `errors` |

### Roles and URL groups

`/api/admin/...` superadmin | `/api/company/...` company | `/api/student/...` student | `/api/auth/...` public/any
logged in

### Test accounts (password: `password`)

admin@skillforce.test, company@skillforce.test, student@skillforce.test, student2@skillforce.test

## 2. Auth (M1) — Done

| Method | URL            | Auth | Body                                                                                    | Notes                     |
|--------|----------------|------|-----------------------------------------------------------------------------------------|---------------------------|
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
|--------|------------|------------|--------------------------|-----------------------------------------------------------------------|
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
  "company": {
    "id": 2,
    "name": "Demo Electrical Sdn Bhd"
  },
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

`applications_count` only appears on company endpoints. `employment_type`: part_time | contract | full_time. `status`:
draft | open | closed.

### Company

| Method | URL                         | Body / Query             | Notes                                                         |
|--------|-----------------------------|--------------------------|---------------------------------------------------------------|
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
    {
      "assessment_module_id": 1,
      "weight": 2,
      "is_required": true
    }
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
|--------|--------------------|-----------------------------------|------------------------------------------------------------------------|
| GET    | /student/jobs      | `?search=&employment_type=&page=` | Only open jobs not past closing date. Search matches title or location |
| GET    | /student/jobs/{id} | -                                 | 404 if not open                                                        |

Student endpoints also return `has_applied` (boolean) on each job.

## 5. Applications (M2) — Done

Application object:

```json
{
  "id": 1,
  "status": "pending",
  "cover_note": "I am interested in this role.",
  "job_match_percent": null,
  "company_notes": null,
  "job": {
    "id": 1,
    "title": "Junior Electrician",
    "employment_type": "contract",
    "company_name": "Demo Electrical Sdn Bhd"
  },
  "student": {
    "id": 3,
    "name": "Demo Student 1",
    "email": "student@skillforce.test",
    "phone": "0129999999",
    "institution": "Demo TVET College",
    "programme": "Electrical Wiring",
    "graduation_year": 2027,
    "skills": [
      "wiring",
      "safety"
    ]
  },
  "assessment_results": [
    {
      "assessment_module_id": 1,
      "module_name": "Safety Gloves Detection",
      "prediction_confidence": 92.5,
      "skillcam_score": 85.0,
      "passed": true,
      "completed_at": "2026-10-20T08:00:00.000000Z"
    }
  ],
  "created_at": "2026-10-17T03:20:00.000000Z"
}
```

Rules:

- `company_notes` is only returned to company users (never to students).
- `job` is included in student endpoints and company detail; `student` and `assessment_results` are included in company
  endpoints. List endpoints may omit some objects.
- `job_match_percent` is `null` until the student has completed the assessments (M3).
- Status values: pending, shortlisted, interviewing, hold_kiv, hired, rejected. `hired` is final.
- Changing to `hired` automatically creates a worker (one worker per company and student).

### Student

| Method | URL                        | Body / Query                             | Notes                                                               |
|--------|----------------------------|------------------------------------------|---------------------------------------------------------------------|
| POST   | /student/jobs/{id}/apply   | `{ "cover_note": "optional, max 2000" }` | 201. 404 if job is not open. 422 if already applied                 |
| GET    | /student/applications      | `?status=&search=&page=`                 | Own applications, paginated, includes `job` and full-result `status_counts` (`hold_kiv` included in `pending`) |
| GET    | /student/applications/{id} | -                                        | Own application with `job` and `assessment_results`. 404 if not own |

### Company

| Method | URL                               | Body / Query                                               | Notes                                                                                                                              |
|--------|-----------------------------------|------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| GET    | /company/jobs/{id}/applications   | `?status=&search=&page=`                                   | Candidates of an own job. Sorted by `job_match_percent` desc (no score last). `search` matches student name. 404 if job is not own |
| GET    | /company/applications/{id}        | -                                                          | Candidate detail with `student`, `job`, `assessment_results`, `company_notes`, and `has_other_active_full_time_employment` (active full-time role at another company) |
| PATCH  | /company/applications/{id}/status | `{ "status": "shortlisted", "company_notes": "optional" }` | Response includes the active full-time employment flag above. Hiring returns a note if the candidate has an active full-time role at another company. 422 if already `hired` |

## 6. Profiles and user management (M1) — Done

### Dashboard

| Method | URL        | Auth               | Notes                                          |
|--------|------------|--------------------|------------------------------------------------|
| GET    | /dashboard | Any logged-in user | Returns three role-specific summary statistics |

The response contains `data.stats`, with each item providing `key`, `label`, and `value`.

| Method    | URL              | Body                                                          | Notes                                       |
|-----------|------------------|---------------------------------------------------------------|---------------------------------------------|
| GET / PUT | /student/profile | phone, institution, programme, graduation_year, bio, skills[] | Own profile; `graduation_year` is 1900-2200 |
| GET / PUT | /company/profile | company_name, industry, address, phone, website, description  | Own profile; website must be a valid URL    |

### Admin: user management — Done
Only students and companies. Superadmin accounts are not listed and cannot be changed (404).

User (list):
```json
{
  "id": 3, "name": "Demo Student 1", "email": "student@skillforce.test", "role": "student", "status": "active",
  "institution": "Demo TVET College", "programme": "Electrical Wiring", "company_name": null, "industry": null,
  "applications_count": 1, "created_at": "..."
}
```

Companies return jobs_count instead of applications_count. The detail endpoint adds profile (student: phone, institution, programme, graduation_year, bio, skills; company: company_name, industry, address, phone, website, description).

| Method | URL | Body / Query | Notes |
|---|---|---|---|
| GET | /admin/users | ?role=&status=&search=&page= | search matches name, email or company name |
| GET | /admin/users/{id} | - | Detail with profile |
| PATCH | /admin/users/{id}/status | { "status": "active" \| "suspended" } | Suspending revokes all the user's login tokens immediately. Jobs of a suspended company are hidden from students and cannot be applied to. Repeating the same status is allowed |

## 7. AI assessment (M3) — Done

### Scoring rules (calculated by the backend, never by the browser)

The browser samples the webcam every ~200 ms and sends the **target-label confidence (0-100) of every frame**. The
backend calculates:

| Metric                  | Rule                                                                                                                                                               |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `prediction_confidence` | Average confidence of all frames                                                                                                                                   |
| `skillcam_score`        | % of frames with confidence >= `frame_pass_confidence` (80)                                                                                                        |
| `passed`                | `skillcam_score` >= module `pass_threshold`                                                                                                                        |
| `job_match_percent`     | Weighted average (by `weight`) of `skillcam_score` over all job modules. `null` until every `is_required` module has a result. Missing optional modules count as 0 |

These three metrics are different measurements and must never be treated as interchangeable. A retake overwrites the
previous result and recalculates `job_match_percent`.

### Model files — Done

`GET /ai-models/{id}/files/{model.json | metadata.json | weights.bin}` — only active models. Global models remain public for baseline compatibility. Company-private models require a Sanctum bearer token and return 404 unless the caller is the owner company, Superadmin, or a student whose application uses the model. The SkillCam loader must pass the token through `requestInit`; this also covers the relative `weights.bin` request.

### Company-owned Stage C resources

Company catalogues contain global active modules plus the current company's own active modules. Company-owned models and modules are isolated; accessing another company's resource returns 404. There is no share-request or public approval workflow.

| Method | URL | Notes |
|---|---|---|
| GET/POST | `/company/ai-models` | List or create private trained models. A company may create at most 5 trained models; new models start inactive. |
| GET/PATCH/DELETE | `/company/ai-models/{id}` | Own resources only. Activate only after all files and metadata target label are valid; delete is rejected when used by modules. Multipart replacement uses `POST /company/ai-models/{id}`. |
| GET/POST | `/company/owned-assessment-modules` | List or create private modules using a global active model or the company's own active model. |
| GET/PATCH/DELETE | `/company/owned-assessment-modules/{id}` | Own modules only; deletion is rejected after job use. |

### Admin

AI model object:

```json
{
  "id": 1,
  "name": "Safety Gloves Detection",
  "description": "...",
  "target_label": "Gloves On",
  "status": "active",
  "files": {
    "model_url": "http://127.0.0.1:8000/api/ai-models/1/files/model.json",
    "metadata_url": "...",
    "weights_url": "..."
  },
  "files_uploaded": true,
  "assessment_modules_count": 1,
  "created_at": "..."
}
```

| Method | URL                   | Body / Query                                                                                                                                      | Notes                                                                                                                                                                                                                                                   |
|--------|-----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| GET    | /admin/ai-models      | `?search=&status=&page=`                                                                                                                          | Paginated                                                                                                                                                                                                                                               |
| POST   | /admin/ai-models      | **multipart/form-data**: name, description?, target_label, status? (active/inactive), model_json (file), metadata_json (file), weights_bin (file) | 201. 422 if model.json is not a Teachable Machine export or `target_label` is not in metadata labels (message lists valid labels)                                                                                                                       |
| GET    | /admin/ai-models/{id} | -                                                                                                                                                 |                                                                                                                                                                                                                                                         |
| POST   | /admin/ai-models/{id} | multipart, same fields; files optional                                                                                                            | **Update uses POST** (multipart cannot use PUT). Upload a file only to replace it. Placeholder (seed) models: upload all three files the first time 422 if the model already has assessment results and files are uploaded (create a new model instead) |
| DELETE | /admin/ai-models/{id} | -                                                                                                                                                 | 422 if used by assessment modules (set inactive instead)                                                                                                                                                                                                |

Assessment module object:

```json
{
  "id": 1,
  "name": "Safety Gloves Detection",
  "description": "...",
  "instruction": "Wear protective gloves...",
  "duration_seconds": 10,
  "pass_threshold": 70,
  "status": "active",
  "ai_model": {
    "id": 1,
    "name": "Safety Gloves Detection",
    "target_label": "Gloves On"
  },
  "jobs_count": 1,
  "created_at": "..."
}
```

| Method    | URL                            | Body / Query                                                                                                                  | Notes                                                     |
|-----------|--------------------------------|-------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|
| GET       | /admin/assessment-modules      | `?search=&status=&page=`                                                                                                      | Paginated                                                 |
| POST      | /admin/assessment-modules      | JSON: name, description?, instruction, ai_model_id, duration_seconds (5-60), pass_threshold (0-100), status (active/inactive) | 201                                                       |
| GET / PUT | /admin/assessment-modules/{id} | PUT same body as POST                                                                                                         |                                                           |
| DELETE    | /admin/assessment-modules/{id} | -                                                                                                                             | 422 if used by jobs or has results (set inactive instead) |

### Student

| Method | URL                                           | Body                                                                  | Notes                                                                                            |
|--------|-----------------------------------------------|-----------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|
| GET    | /student/applications/{id}/assessment         | -                                                                     | Modules to complete, with model URLs and any existing result. 404 if not own application         |
| POST   | /student/applications/{id}/assessment-results | `{ "assessment_module_id": 1, "frame_confidences": [90, 95.5, ...] }` | 201. 5 to 600 numbers, each 0-100. 422 if module not in the job or application is hired/rejected |

GET response:

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "application_id": 1,
    "application_status": "pending",
    "frame_pass_confidence": 80,
    "job_match_percent": null,
    "assessment_complete": false,
    "modules": [
      {
        "id": 1,
        "name": "Safety Gloves Detection",
        "instruction": "Wear protective gloves...",
        "duration_seconds": 10,
        "pass_threshold": 70,
        "weight": 1,
        "is_required": true,
        "ai_model": {
          "id": 1,
          "name": "...",
          "target_label": "Gloves On",
          "model_url": "http://127.0.0.1:8000/api/ai-models/1/files/model.json",
          "metadata_url": "..."
        },
        "result": null
      }
    ]
  }
}
```

POST response:

```json
{
  "success": true,
  "message": "Assessment result saved",
  "data": {
    "result": {
      "assessment_module_id": 1,
      "prediction_confidence": 85,
      "skillcam_score": 75,
      "passed": true,
      "completed_at": "..."
    },
    "job_match_percent": null,
    "assessment_complete": false
  }
}
```

Company users see the results inside the application endpoints (section 5): `job_match_percent` and`assessment_results`.

## 8. Workforce and client orders (M4) — Done

All endpoints are for role `company`. Business rules: see `docs/workflow-rules.md` (it wins over this file).

### Objects

Worker:

```json
{
  "id": 2,
  "status": "active",
  "availability": "busy",
  "employment_type": "part_time",
  "start_date": "2026-09-15",
  "contract_duration": 6,
  "end_date": "2026-12-15",
  "student": {
    "id": 4,
    "name": "Demo Student 2",
    "email": "student2@skillforce.test",
    "phone": "0129999999",
    "institution": "Demo TVET College",
    "programme": "Electrical Wiring",
    "graduation_year": 2027,
    "skills": [
      "wiring",
      "safety"
    ]
  },
  "active_assignments_count": 4,
  "assignments": [],
  "created_at": "..."
}
```

`active_assignments_count` appears on list and detail. `assignments` (newest first, each with `order`) appears on the
detail only. `contract_duration` and `end_date` are present when `employment_type` is `contract`. `graduation_year`
is inside the `student` object.

Client order:

```json
{
  "id": 1,
  "client_name": "Mr. Tan",
  "client_contact": "012-3456789",
  "title": "Rewire kitchen of a terrace house",
  "description": "...",
  "location": "Ayer Keroh, Melaka",
  "scheduled_date": "2026-10-25",
  "deadline": "2026-11-05",
  "status": "in_progress",
  "assignments_count": 4,
  "assignments": [],
  "created_at": "...",
  "updated_at": "..."
}
```

`assignments` (each with `worker`) appears on detail and after create/update/cancel only. `status`: new, assigned,
in_progress, completed, cancelled. It is **derived automatically** from the assignments; the client never sends it.

Assignment:

```json
{
  "id": 3,
  "title": "Install ceiling lights (bedrooms)",
  "details": "...",
  "status": "in_progress",
  "progress_percent": 40,
  "dispatch_date": "2026-10-29",
  "dispatch_notes": null,
  "student_notes": "First bedroom is done.",
  "submitted_at": null,
  "order": {
    "id": 2,
    "title": "Install ceiling fans and lights",
    "client_name": "Ms. Lim",
    "status": "in_progress"
  },
  "worker": {
    "id": 2,
    "student_name": "Demo Student 2",
    "status": "active",
    "availability": "busy"
  },
  "created_at": "..."
}
```

`status`: assigned, in_progress, submitted, needs_correction, approved, cancelled.

### Workers

| Method | URL                   | Body / Query                                                                       | Notes                                                         |
|--------|-----------------------|------------------------------------------------------------------------------------|---------------------------------------------------------------|
| GET    | /company/workers      | `?status=&availability=&search=&page=`                                             | Own workers. `search` matches the student name                |
| GET    | /company/workers/{id} | -                                                                                  | Own worker with assignment history. 404 if not own            |
| PATCH  | /company/workers/{id} | `{ "availability": "available\|busy\|unavailable", "status": "active\|inactive" }` | At least one field. Set manually, never changed automatically |

`contract_duration` (months) and `end_date` (computed from `start_date` + `contract_duration`) are returned when
`employment_type` is `contract`. `graduation_year` is inside the `student` object.

### Client orders

| Method | URL                         | Body / Query                                                                                                                                                     | Notes                                                                                                                                     |
|--------|-----------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| GET    | /company/orders             | `?status=&search=&page=`                                                                                                                                         | `search` matches title or client name                                                                                                     |
| POST   | /company/orders             | `client_name` (required), `title` (required), `client_contact`, `description`, `location`, `scheduled_date`, `deadline` (>= `scheduled_date` when both are sent) | 201, status `new`                                                                                                                         |
| GET    | /company/orders/{id}        | -                                                                                                                                                                | With assignments                                                                                                                          |
| PUT    | /company/orders/{id}        | same as POST                                                                                                                                                     | 422 if the order is cancelled. `status` in the body is ignored                                                                            |
| POST   | /company/orders/{id}/cancel | -                                                                                                                                                                | 422 if already cancelled, completed, or any assignment is `submitted`. Cancellable assignments become `cancelled` in the same transaction |
| DELETE | /company/orders/{id}        | -                                                                                                                                                                | Only when order status is `cancelled`. 422 otherwise                                                                                  |

### Assignments

| Method | URL                              | Body / Query                                                                             | Notes                                                                                                                                                                            |
|--------|----------------------------------|------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| POST   | /company/orders/{id}/assignments | `worker_id` (required), `title` (required), `details`, `dispatch_date`, `dispatch_notes` | 201, status `assigned`. 422 if the order is completed or cancelled, the worker is `inactive` or `unavailable`, or the worker is not of this company (`busy` workers are allowed) |
| GET    | /company/assignments             | `?status=&order_id=&worker_id=&search=&page=`                                            | Own assignments (through the order's company). `search` matches the title                                                                                                        |
| GET    | /company/assignments/{id}        | -                                                                                        | With `order` and `worker`                                                                                                                                                        |
| PUT    | /company/assignments/{id}        | any of `worker_id`, `title`, `details`, `dispatch_date`, `dispatch_notes`                | Only when status is assigned, in_progress or needs_correction. `worker_id` can only change while status is `assigned`                                                            |
| POST   | /company/assignments/{id}/cancel | -                                                                                        | Only from assigned, in_progress, needs_correction                                                                                                                                |
| DELETE | /company/assignments/{id}        | -                                                                                        | 422 if it was ever submitted or has reviews (cancel instead)                                                                                                                     |

## 9. Tasks, review and portfolio (M5) — Done

All endpoints require `role:student` unless noted.

### Student — Tasks

| Method | URL                          | Body / Query                                                     | Notes                                                                                      |
|--------|------------------------------|------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| GET    | /student/work-companies      | -                                                                | Active companies where the student is a worker; used for conditional company filters      |
| GET    | /student/tasks               | `?status=&search=&company_id=&page=`                             | My assignments, paginated. Default excludes `cancelled`. `search` matches title/details/client name |
| GET    | /student/tasks/{id}          | -                                                                | Task detail with review history. 404 if not own task                                       |
| PATCH  | /student/tasks/{id}/progress | `{ "progress_percent": 0-100, "student_notes?": "..." }`         | 0-100. Task must be in `assigned`, `in_progress`, or `needs_correction` status             |
| POST   | /student/tasks/{id}/submit   | `{ "student_notes?": "..." }`                                    | status becomes `submitted`. `progress_percent` locked to `100`. Students can never approve |
| DELETE | /student/tasks/{id}          | -                                                                | Removes own cancelled task. 422 if not cancelled. 404 if not own                           |

### Student — Progress Logs

| Method | URL                                     | Body / Query                                                       | Notes                                                                              |
|--------|-----------------------------------------|--------------------------------------------------------------------|------------------------------------------------------------------------------------|
| POST   | /student/tasks/{id}/progress-log        | multipart/form-data: progress_percent?, caption?, private_note?, files[] | 201. At least one field required. Max 5 files, 5 MB each, image/PDF. Company-visible fields set task to `in_progress` |
| GET    | /student/tasks/{id}/progress-log        | `?page=`                                                           | Own progress logs with proof files, paginated                                      |
| GET    | /proof-files/{id}                       | -                                                                  | Download own proof file (private storage)                                          |

### Student — Portfolio

| Method | URL                 | Query   | Notes                                                                 |
|--------|---------------------|---------|-----------------------------------------------------------------------|
| GET    | /student/portfolio  | `?page=` | My verified portfolio entries, paginated. **No longer auto-created on task approval.** |

### Company — Reviews

| Method | URL                              | Body / Query                                               | Notes                                                                                                            |
|--------|----------------------------------|------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|
| GET    | /company/reviews                 | `?status=&search=&page=`                                   | Assignments in `submitted` status, paginated. `search` matches assignment title                                 |
| POST   | /company/assignments/{id}/review | `{ "decision": "approved\|correction_requested", "feedback": "...", "rating?": 1-5 }` | decision: approved / correction_requested. Rating 1-5 required when approved |

### Company — Progress Logs

| Method | URL                                     | Query   | Notes                                                                              |
|--------|-----------------------------------------|---------|------------------------------------------------------------------------------------|
| GET    | /company/assignments/{id}/progress-log  | `?page=` | Company-visible progress logs (private_note hidden), paginated                     |
| GET    | /proof-files/{id}                       | -       | Download company-visible proof file (private storage)                              |

correction_requested: resets progress_percent to 0
submit (student): locks progress_percent to 100

Progress log rules:
- `progress_percent`: integer 0–100
- `caption`: max 1000 characters
- `private_note`: max 2000 characters — company CANNOT see this
- `files`: max 5 files per log, max 5 MB each, image/PDF only (jpg, jpeg, png, webp, pdf)
- Cannot add progress log if assignment status is `submitted`, `approved`, `needs_correction`, or `cancelled`
- Cannot add progress log if worker status is `inactive`
- Company-visible fields (progress_percent, caption, files) set task status to `in_progress` when moving from `assigned`

**Request body examples:**

PATCH `/student/tasks/{id}/progress`:
```json
{
  "progress_percent": 75,
  "student_notes": "Working on wiring, almost done"
}
```

POST `/student/tasks/{id}/submit`:
```json
{
  "student_notes": "Task completed and ready for review"
}
```

POST `/company/assignments/{id}/review`:
```json
{
  "decision": "approved",
  "feedback": "Great workmanship and safety compliance",
  "rating": 5
}
```


## 10. Badges / Achievements (M6) — Done

Badges and certificates are issued by companies to workers (students). They share the same `achievements` table; `type` distinguishes `badge` (image) from `certificate` (image or PDF). Each issued item gets a unique random `verification_hash` used as an online record lookup code; it is not a cryptographic signature of the uploaded file. New credentials have `status: valid`; companies can revoke them, after which public verification reports `status: revoked`.

### Achievement object

```json
{
  "id": 1,
  "title": "Skilled Electrician Associate",
  "description": "Completed multiple electrical wiring assignments with excellent quality",
  "feedback": "Excellent workmanship and safety compliance",
  "type": "badge",
  "file_type": "image",
  "file_path": "badges/6vv76zIFRVmpo80ggfGmnFwbgeKwoMkjeqfaSUtm.jpg",
  "verification_hash": "bjNgqwC7Ba9k56KmaZSfBtkbj70P6nQx",
  "status": "valid",
  "revoked_at": null,
  "issued_at": "2026-11-15T11:48:30.000000Z",
  "created_at": "2026-11-15T11:47:54.000000Z",
  "company": {
    "id": 2,
    "name": "Demo Company",
    "email": "company@skillforce.test"
  },
  "student": {
    "id": 4,
    "name": "Demo Student 2",
    "email": "student2@skillforce.test"
  },
  "worker": {
    "id": 2
  },
  "assignment": {
    "id": 6,
    "title": "Install outdoor security light"
  }
}
```

`file_type`: `image` or `pdf`. `type`: `badge` or `certificate`. A `badge` must have `file_type: image`; a `certificate` may have `file_type: image` or `pdf`. Max file size: 5 MB.

### Company (role:company)

| Method | URL | Body / Query | Notes |
|--------|-----|--------------|-------|
| GET | /company/badges | `?search=&type=&page=` | Own workers' achievements. `search` matches title, description, or student name. `type` filters `badge` \| `certificate`. Paginated |
| POST | /company/badges | multipart/form-data: title, description, feedback?, type, file_type, file, worker_id, assignment_id? | 201. Badge → image only; Certificate → image or PDF. `worker_id` must belong to this company |

POST `/company/badges` (multipart/form-data fields):
```
title=Skilled Electrician Associate
description=Completed multiple electrical wiring assignments with excellent quality
feedback=Excellent workmanship and safety compliance
type=badge
file_type=image
file=<binary file>
worker_id=2
assignment_id=6
```

| GET | /company/badges/{id} | - | 404 if not own worker's achievement |
| PATCH | /company/badges/{id}/revoke | - | Revokes own credential; repeated requests are safe |
| GET | /company/badges/{id}/download | - | Returns file as download. Sets `Content-Disposition` header |

### Student (role:student)

| Method | URL | Query | Notes |
|--------|-----|-------|-------|
| GET | /student/badges | `?type=&page=` | Own worker's achievements. `type` filters `badge` \| `certificate`. Paginated |
| GET | /student/badges/{id} | - | 404 if not own worker's achievement |
| GET | /student/badges/{id}/download | - | Returns file as download. Sets `Content-Disposition` header |

### Public (no auth required)

| Method | URL | Notes |
|--------|-----|-------|
| GET | /api/badges/{hash}/verify | Public online record lookup. Returns credential title, status, issue date, holder and issuer names, and file URL. Does not expose emails, feedback, or internal storage paths |
| GET | /api/public/portfolio/{student_id} | Public portfolio list for a student. Paginated. Supports `?type=` filter |
| GET | /api/public/portfolio/{student_id}/{badge_id} | Public single badge detail for a student |
| GET | /api/public/portfolio/{student_id}/{badge_id}/download | Public badge file download |

**Note:** All public endpoints are prefixed with `/api/` in the URL but are served without authentication middleware. The frontend axios client already sets `baseURL` to `/api`, so frontend calls use `/public/portfolio/...` etc.
Public portfolio and verification responses omit holder/issuer email addresses and internal record relationships. A `valid` response means the code matches a current system record; it does not cryptographically verify downloaded file contents.

## 11. Expense Receipts (M4) — Done

Receipts are expense proofs submitted by students and paid/approved by companies.

### Student — Receipts

| Method | URL | Body / Query | Notes |
|--------|-----|--------------|-------|
| POST | /student/tasks/{id}/receipts | multipart/form-data: receipt_file, amount, expense_date, description | 201. Links receipt to a task |

POST `/student/tasks/{id}/receipts` (multipart/form-data fields):
```
receipt_file=<binary file>
amount=150.00
expense_date=2026-10-25
description=Electrical wiring materials
```

| GET | /student/tasks/{id}/receipts | - | Receipts for a specific task |
| GET | /student/receipts | `?company_id=&page=` | Own receipts, paginated; optional company filter |
| GET | /student/receipts/{id} | - | Receipt detail |
| GET | /student/receipts/{id}/download | - | Download receipt file |
| GET | /student/receipts/{id}/download-proof | - | Download proof file (payment proof) |
| DELETE | /student/receipts/{id} | - | Delete own receipt |

### Company — Receipts

| Method | URL | Body / Query | Notes |
|--------|-----|--------------|-------|
| GET | /company/receipts | `?page=` | All receipts for company's workers, paginated |
| GET | /company/receipts/{id} | - | Receipt detail |
| GET | /company/receipts/{id}/download | - | Download receipt file |
| PATCH | /company/receipts/{id}/approve | - | Approve receipt |
| PATCH | /company/receipts/{id}/reject | - | Reject receipt |
| POST | /company/receipts/pay | - | Mark receipts as paid |
| GET | /company/receipts/{id}/download-proof | - | Download payment proof |
| GET | /company/receipts/payment-history | `?page=` | Payment history, paginated |

