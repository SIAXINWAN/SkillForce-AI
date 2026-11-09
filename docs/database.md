# Database Schema (Up to 19 Tables, Grouped by Module)

General rules: Every table has `id`, `created_at`, and `updated_at`.

Foreign key naming: `xxx_id`. All statuses use string values, with lowercase values separated by underscores.

Only the Tech Lead can add or modify migrations. Other members must create an Issue if they need to change the database schema.

## M1 Authentication and Profiles

**users**

- `name`, `email` (unique), `password`
- `role`: `superadmin` | `company` | `student`
- `status`: `active` | `suspended` (default: `active`)

**student_profiles**

- `user_id` (FK to `users`, unique)
- `phone`, `institution`, `programme`, `graduation_year`, `bio`
- `skills` (JSON, array of skill names)

**company_profiles**

- `user_id` (FK to `users`, unique)
- `company_name`, `industry`, `address`, `phone`, `website`, `description`

(`personal_access_tokens` is provided by Sanctum. Do not modify it.)

## M2 Jobs and Applications

**job_vacancies**

- `company_id` (FK to `users`)
- `title`, `description`, `requirements`, `location`
- `employment_type`: `part_time` | `contract` | `full_time`
- `status`: `draft` | `open` | `closed`
- `closing_date` (nullable)

**job_assessment_modules** (Pivot table between `job_vacancies` and assessment modules)

- `job_vacancy_id` (FK to `job_vacancies`)
- `assessment_module_id` (FK to `assessment_modules`)
- `weight` (integer, used to calculate Job Match %, default: 1)
- `is_required` (boolean)
- Unique constraint on (`job_vacancy_id`, `assessment_module_id`)

**applications**

- `job_vacancy_id` (FK to `job_vacancies`)
- `student_id` (FK to `users`)
- `status`: `pending` | `shortlisted` | `interviewing` | `hold_kiv` | `hired` | `rejected`
- `cover_note` (nullable)
- `job_match_percent` (decimal 5,2, nullable)
- `company_notes` (nullable)
- Unique constraint on (`job_vacancy_id`, `student_id`)

## M3 AI Visual Assessment (Managed by the Tech Lead)

**ai_models** (Teachable Machine models uploaded by the Superadmin)

- `name`, `description`
- `model_path`, `metadata_path`, `weights_path` (paths to model files in storage)
- `target_label` (the label that counts as a correct result)
- `status`: `active` | `inactive`

**assessment_modules** (SkillCam assessment catalogue)

- `ai_model_id` (FK to `ai_models`)
- `name`, `description`
- `instruction` (tells students what action to perform)
- `duration_seconds`
- `pass_threshold` (decimal 5,2, the score required to pass)
- `status`: `active` | `inactive`

**application_assessment_results**

- `application_id` (FK to `applications`)
- `assessment_module_id` (FK to `assessment_modules`)
- `prediction_confidence` (decimal 5,2, model output)
- `skillcam_score` (decimal 5,2, overall assessment score)
- `passed` (boolean)
- `evidence_path` (nullable, screenshot evidence)
- `raw_result` (JSON, nullable)
- `completed_at`
- Unique constraint on (`application_id`, `assessment_module_id`)

## M4 Workers and Client Orders

**workers** (Automatically created when an application changes to `hired`)

- `company_id` (FK to `users`)
- `student_id` (FK to `users`)
- `application_id` (FK to `applications`, nullable)
- `employment_type`: `part_time` | `contract` | `full_time`
- `availability`: `available` | `busy` | `unavailable`
- `status`: `active` | `inactive`
- `start_date`
- `contract_duration` (nullable, months — only applicable when `employment_type` is `contract`)
- Unique constraint on (`company_id`, `student_id`)

**client_orders** (Tempahan, manually entered by the company)

- `company_id` (FK to `users`)
- `client_name`, `client_contact`, `title`, `description`, `location`
- `scheduled_date`, `deadline` (nullable)
- `status`: `new` | `assigned` | `in_progress` | `completed` | `cancelled`

**order_assignments** (Task assignment and progress; shared by M4 and M5)

- `client_order_id` (FK to `client_orders`)
- `worker_id` (FK to `workers`)
- `title`, `details`
- `dispatch_date`, `dispatch_notes` (nullable)
- `progress_percent` (0–100)
- `status`: `assigned` | `in_progress` | `submitted` | `needs_correction` | `approved`
- `student_notes` (nullable)
- `submitted_at` (nullable)

## M5 Verification and Portfolio

**task_reviews** (One record per review, preserving revision history)

- `order_assignment_id` (FK to `order_assignments`)
- `reviewer_id` (FK to `users`, must be a company)
- `decision`: `approved` | `correction_requested`
- `feedback` (text)
- `rating` (tinyint 1–5, required when approved)
- `reviewed_at`

**portfolio_entries** (Automatically created when an assignment is approved)

- `student_id` (FK to `users`)
- `company_id` (FK to `users`)
- `order_assignment_id` (FK to `order_assignments`, unique)
- `title`, `description`
- `rating`, `feedback` (copied from the review)
- `completed_at`
