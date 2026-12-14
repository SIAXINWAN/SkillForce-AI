# Engineering and Product Workflow

These rules summarize current implementation conventions. For endpoint details use `docs/api.md`; for schema details use `docs/database.md`; for testing status use `docs/testing-readiness.md`. Route definitions, migrations, request validation, and authorization code are authoritative when a document and implementation disagree.

## Source control

- Work on a task-specific branch created from the team's agreed integration branch. Use a `docs/` prefix for documentation-only work.
- Keep changes scoped and reviewable. Do not commit secrets, local `.env` files, personal test data, or generated user media.
- Before requesting review, inspect `git diff`, run the checks relevant to changed code, and summarize any checks not run. Push/merge only when authorized by the repository owner.

## API and authorization

- API routes are rooted at `/api`; module route files are loaded by `backend/routes/api.php`.
- Authenticate with Sanctum and apply role middleware to protected role routes. Controllers must validate inputs and authorize ownership before reading, changing, exporting, or downloading records.
- Company-owned data must be scoped using the authenticated company. Never trust a `company_id` supplied by a client request as proof of ownership.
- Preserve the common JSON error shape for JSON API errors: `{success, message, errors}`. File downloads are attachment responses and have their own content headers.
- Keep account credentials, API keys, access tokens, private media, and production data out of logs and source control.

## Assessment and score integrity

- Backend services own authoritative assessment results; the frontend presents stored diagnostics and does not invent or silently recompute scores.
- `prediction_confidence`, `skillcam_score`, and `job_match_percent` describe different measures.
- Single Action and Sequential SOP are distinct evaluation types. For the current single-action physical formula and sequential compliance behavior, see the current scoring reference in `docs/api.md` and the source scorer.
- Teachable Machine and Gemini Video VLM are selectable engines, not mandatory paired engines. Never show a VLM score unless a VLM result exists.
- Preserve assessment consent/version semantics and required-assessment submission gates when changing student or company flows.

## Database and private files

- Use a new forward migration for schema changes; migrations in `backend/database/migrations/` define the actual database schema.
- Check foreign-key constraints, nullable/in-progress states, indexes, and ownership boundaries before changing data relationships.
- Keep resumes, assessment videos/evidence, task proofs, payment proofs, and other private media on private storage and serve them only through authorized endpoints.
- Admin and Company data exports are export-only conveniences, not a restore service. The Admin SQL export excludes user and token rows; it must not replace an operational backup/restore plan.

## Testing phase discipline

- Separate “implemented,” “automated checks pass,” “manually accepted,” and “production ready.” Do not mark a feature tested based only on its presence in the code.
- Use disposable test data and dedicated test accounts. Record the tested commit/environment, scenario, result, and any defects in `docs/testing-readiness.md` or the team's issue tracker.
- Review the latest branch CI results and run relevant regression checks before approving a merge. Do not claim a check was run unless it was actually run.
