# Backend (Laravel API)

This directory contains Talentry's Laravel 12 API, migrations, seeders, feature/unit tests, and the Node.js SkillCam inference runtime at `skillcam-inference/`.

## Local requirements

- PHP 8.2 or newer, Composer 2, MySQL 8.
- PHP extensions required by Laravel; enable `pdo_mysql` and `zip` (the latter is required for Company ZIP export).
- Node.js 24 + npm for the SkillCam inference worker runtime.
- `mysqldump` / MySQL client tools for Admin SQL export.
- Gemini API credentials only when exercising Gemini Video VLM paths.

## Setup

From this directory in PowerShell:

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Configure `DB_*` in `.env` for a local MySQL database, then run:

```powershell
php artisan migrate
php artisan db:seed
```

The seeder creates demo users and related records. Use it only on a disposable local database. Start the API with `php artisan serve`.

For first-party browser authentication, keep the frontend and API hostnames consistent (for example, use `localhost` for both). Set `SANCTUM_STATEFUL_DOMAINS` and `CORS_ALLOWED_ORIGINS` to the exact frontend origin. Production deployments must serve HTTPS and set `SESSION_SECURE_COOKIE=true`; session cookies are HttpOnly and SameSite=Lax.

### Queue worker and SkillCam

Install the Node runtime dependencies once:

```powershell
cd skillcam-inference
npm ci
cd ..
```

Run the database queue worker in a separate terminal while testing assessments:

```powershell
php artisan queue:work database --queue=default --timeout=600 --tries=3
```

The worker invokes Node for asynchronous frame extraction/inference. Set `SKILLCAM_NODE_BINARY` in `.env` only when `node` is not available in the worker's PATH. Set `GEMINI_API_KEY` to test the Gemini Video VLM engine. Engine selection is per assessment configuration; Gemini and Teachable Machine are complementary, not universally required together.

Uploaded assessment media and work proofs are stored on Laravel's private disk and served through authorized/signed endpoints. Do not move private media into a public web root. For a deployment migrating legacy media, inspect `php artisan skillcam:migrate-public-media --dry-run` before running the migration command.

### Export configuration

- Company CSV ZIP export requires PHP's ZIP extension (`ZipArchive`).
- Admin SQL export requires a MySQL connection and `mysqldump`; configure `MYSQLDUMP_BINARY` with the executable path if auto-discovery does not work.
- Admin export omits rows from `users` and `personal_access_tokens`; it is not a full restorable backup. See the endpoint notes in `../docs/api.md`.

## Tests

The PHPUnit configuration uses MySQL database `skillforce_ai_test`. Create/configure that test database before running:

```powershell
php artisan test
```

For the Node inference runtime:

```powershell
cd skillcam-inference
npm test
```

These commands are documented for the testing phase; this README update did not execute them. Keep `.env`, credentials, user uploads, generated exports, and local database contents out of commits.
