# Database Overview

**Status:** implementation reference; keep synchronized with Laravel migrations. The migrations in `backend/database/migrations/` are the authoritative schema definition. This document is an overview, not a substitute for reading the migration before changing a field or constraint.

The migration set currently creates **28 tables**, including Laravel infrastructure tables. Later migrations extend several tables, so table creation files alone do not describe the full current schema.

## Tables by concern

### Accounts and platform

| Tables | Purpose |
| --- | --- |
| `users`, `student_profiles`, `company_profiles` | Identity, roles/status, student and company profile data; current consent/terms fields are also attached to users |
| `personal_access_tokens`, `password_reset_tokens`, `sessions` | Authentication and session infrastructure |
| `platform_settings` | Platform-wide settings, including maintenance mode |

### Jobs and practical assessment

| Tables | Purpose |
| --- | --- |
| `job_vacancies`, `applications`, `application_events` | Company vacancies, student applications, hiring/review activity |
| `ai_models`, `assessment_modules`, `job_assessment_modules` | Global/company AI models, assessment definitions, and per-vacancy module requirements/weights |
| `application_assessment_results` | Assessment attempts/results, engine output, policy/diagnostic data, and submission state |

Assessment configuration supports both single actions and sequential SOP-style tasks, and engine selection is per assessment. Check the latest migrations and scorer implementation before documenting a scoring rule as universal.

### Workforce, task delivery, and credentials

| Tables | Purpose |
| --- | --- |
| `workers`, `client_orders`, `order_assignments` | Hired-worker records, client work orders, and assigned tasks |
| `task_progress_logs`, `task_proof_files`, `task_reviews` | Student progress, private evidence files, and company review history |
| `expense_receipts`, `expense_payments` | Student expense claims and company payment/proof records |
| `achievements` | Company-issued badges/certificates and verification/revocation data |

### Laravel infrastructure

| Tables | Purpose |
| --- | --- |
| `cache`, `cache_locks` | Database cache driver |
| `jobs`, `job_batches`, `failed_jobs` | Database queue driver and failed job tracking |

## Data ownership and privacy notes

- A company-owned record must be scoped through the authenticated company identity/relationships. Never use a client-supplied `company_id` as authorization.
- Student assessment videos, evidence, resumes, and work proofs may contain private data. Storage location and access rules are defined in application code and filesystem configuration; do not expose private files by making the storage directory public.
- The Admin SQL export omits rows in `users` and `personal_access_tokens`, while still exporting schema. It is not a complete restorable backup. Company ZIP export is scoped to the authenticated company and produces CSV data, not a database snapshot.
- Do not store plaintext passwords. Sanctum token rows and credential material should be treated as secrets.

## Migration workflow

1. Inspect the existing migrations and model relationships before changing schema.
2. Add a new forward migration; do not edit an already-applied migration to change an existing environment.
3. Verify the migration on a disposable local/test database and document any backfill or deployment ordering requirement.
4. Preserve company isolation, foreign-key behavior, nullable states for in-progress assessments, and relevant indexes.

The project team should review schema changes before merge. Any older team-specific ownership rule should be confirmed with the current maintainer rather than inferred from this overview.
