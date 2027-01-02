# Testing Readiness

**Project stage:** implementation is nearing feature freeze; the system is entering a dedicated testing and stabilization phase. This document is a validation plan, not a test report. No checklist item should be treated as passed until someone records the result against the current build and environment.

## Test environment prerequisites

- Use a disposable MySQL database with the current migrations applied; backend PHPUnit configuration targets `skillforce_ai_test`.
- Use separate test accounts for `superadmin`, `company`, and `student` roles. Do not use the repository's seeded demo credentials in a shared or production environment.
- Run the Laravel API, Vite frontend, and database queue worker. Install `backend/skillcam-inference` dependencies for real Teachable Machine inference.
- Configure a valid server-side Gemini API key only for scenarios that use `video_vlm`.
- Enable PHP ZIP for Company export and configure `mysqldump` for Admin SQL export.
- Use synthetic video, test resumes, and dummy receipts. Confirm private media remains inaccessible to unauthorized users.

## Acceptance areas

| Area | Minimum scenarios to validate | Result |
| --- | --- | --- |
| Auth and role access | Direct registration route is unavailable; OTP is required; login/OTP/reset throttles; HttpOnly session cookie and CSRF; logout/session restore; suspended user cannot continue | Automated suite passed; manual browser/deployment check not recorded |
| Maintenance mode | Admin can access console and disable maintenance; Student/Company see the custom notice; retry refresh works; login remains available; non-admin APIs follow intended maintenance policy | Not recorded |
| Account consent | A student accepts the current SkillCam policy once; other assessment modules do not ask again; policy version changes require a fresh decision | Not recorded |
| Vacancy and hiring | Company creates/publishes vacancy and assessment requirements; student applies/uploads resume; company reviews proof and changes status; hired worker is created | Not recorded |
| Teachable Machine | Upload/activate valid model; target label and sampled frames are handled; one-action detection does not require consecutive frames; low confidence/absence and repeat attempts are sensible | Not recorded |
| Single Action scoring | Confirm diagnostic values and displayed formula: completion x 55% + longest-run recognition confidence x 30% + stability x 15%; validate one-frame and sustained-action examples | Not recorded |
| Sequential SOP scoring | Validate required steps, ordering, omissions, violations, and gate behavior; confirm a high quality score cannot override failed required-step compliance | Not recorded |
| Gemini Video VLM | Test configured `video_vlm` alone and hybrid engine paths; verify genuine VLM output, failure/timeout handling, and that no VLM result is implied when engine/API is unavailable | Not recorded |
| Final assessment and hiring gate | Draft vs submitted state; module pass/fail; required assessment gate; score breakdown and candidate list status; hiring actions disabled until appropriate conditions | Not recorded |
| Workforce | Assign worker to order; progress logs and proof; review/return/approve; expense claim, receipt payment proof, badge/certificate issue/revoke and public verification | Not recorded |
| Company data isolation | Company A cannot view/export Company B records through UI, API, file/download endpoints, or crafted IDs | Not recorded |
| Exports | Company ZIP contains expected CSVs, safe filename, correct company scope; Admin SQL output/omissions and failure modes are clear; exports are never presented as restore-ready backup | Not recorded |
| Responsive UI and accessibility | Narrow viewport, keyboard operation, modal focus/close behavior, long names/notices, loading/empty/error states, readable score formula | Not recorded |

## Commands available to the test team

Run from each package directory as appropriate:

```powershell
# backend/
php artisan test

# frontend/
npm run lint
npm run build

# backend/skillcam-inference/
npm test
```

After the authentication hardening update, the full backend suite passed (134 tests, 639 assertions), frontend lint completed with 0 errors (existing warnings remain), and the frontend production build completed. These checks do not replace the manual acceptance items above.

The repository's CI runs backend PHPUnit and frontend lint/build. Review the latest CI run for the target branch; local documentation changes alone do not establish application health.

## Release gate

Before calling implementation closed, record environment, commit SHA, test date, owner, observed result, and linked defect for each applicable acceptance area. Triage failures, rerun affected regression scenarios, and document known limitations. Production acceptance should also include backup/restore procedures maintained outside the filtered Admin export, secrets management, storage retention, and operational monitoring.
