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
| GET    | /student/applications      | `?status=&page=`                         | Own applications, paginated, includes `job`                         |
| GET    | /student/applications/{id} | -                                        | Own application with `job` and `assessment_results`. 404 if not own |

### Company

| Method | URL                               | Body / Query                                               | Notes                                                                                                                              |
|--------|-----------------------------------|------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| GET    | /company/jobs/{id}/applications   | `?status=&search=&page=`                                   | Candidates of an own job. Sorted by `job_match_percent` desc (no score last). `search` matches student name. 404 if job is not own |
| GET    | /company/applications/{id}        | -                                                          | Candidate detail with `student`, `job`, `assessment_results`, `company_notes`                                                      |
| PATCH  | /company/applications/{id}/status | `{ "status": "shortlisted", "company_notes": "optional" }` | `status` required. Omit `company_notes` to keep the old notes. 422 if the application is already `hired`                           |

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

## 9. Tasks, review and portfolio (M5) — In Progress

All endpoints require `role:student` unless noted.

### Student

| Method | URL                          | Body                                                     | Notes                                                                                      |
|--------|------------------------------|----------------------------------------------------------|--------------------------------------------------------------------------------------------|
| GET    | /student/tasks               | `?status=`                                               | My assignments, paginated                                                                  |
| GET    | /student/tasks/{id}          | -                                                        | Task detail with review history. 404 if not own task                                       |
| PATCH  | /student/tasks/{id}/progress | `{ "progress_percent": 0-100, "student_notes?": "..." }` | 0-100. Task must be in `assigned`, `in_progress`, or `needs_correction` status             |
| POST   | /student/tasks/{id}/submit   | `{ "student_notes?": "..." }`                            | status becomes `submitted`. `progress_percent` locked to `100`. Students can never approve |
| GET    | /student/portfolio           | `?page=`                                                 | My verified portfolio entries, paginated                                                   |
| DELETE | /student/tasks/{id}          | -                                                        | Removes own cancelled task. 422 if not cancelled. 404 if not own                           |

### Company

| Method | URL                              | Body                                                                                  | Notes                                                                                                            |
|--------|----------------------------------|---------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|
| GET    | /company/reviews                 | `?page=`                                                                              | Assignments in `submitted` status, paginated                                                                     |
| POST   | /company/assignments/{id}/review | `{ "decision": "approved\|correction_requested", "feedback": "...", "rating?": 1-5 }` | decision: approved / correction_requested. Rating 1-5 required when approved. Approved creates a portfolio entry |

correction_requested: resets progress_percent to 0
submit (student): locks progress_percent to 100