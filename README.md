# Talentry (SkillForce AI)

Talentry is a TVET skills assessment, recruitment, and workforce management platform. The repository keeps the Laravel API and React client in a single project:

- `backend/` — Laravel 12 REST API, database migrations, queued SkillCam video inference.
- `frontend/` — React 19 + Vite web application for public, student, company, and superadmin experiences.
- `backend/skillcam-inference/` — Node.js/TensorFlow.js worker runtime for server-side Teachable Machine inference.
- `docs/` — API, data model, UI guidance, and testing readiness notes.

The system is at the implementation-to-testing transition. A feature being present in the code does not mean it has passed end-to-end or production acceptance; use [testing readiness](docs/testing-readiness.md) as the current checklist.

## Local setup (Windows / Laragon)

### Prerequisites

- PHP 8.2+, Composer 2, MySQL 8, Node.js 24 + npm, Git.
- PHP extensions required by Laravel, including `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, and `zip` (ZIP is needed for Company export).
- MySQL client `mysqldump` if using the Admin SQL export.
- Gemini API key only if testing Gemini Video VLM assessments. See environment configuration below.

Exact pinned versions in the former development environment are historical references, not a guarantee that every patch version is required. See [VERSIONS.md](VERSIONS.md).

### Install dependencies and configure

Start MySQL from Laragon, then create a local database named `skillforce` (or set another name in `backend/.env`). From PowerShell:

```powershell
mysql -u root -e "CREATE DATABASE skillforce CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Edit `backend/.env` with your local MySQL credentials. Then:

```powershell
php artisan migrate
php artisan db:seed
```

The development seeder includes demo users and sample records. It is intended only for a fresh local database; do not run it against production or a database with data you need to preserve.

Install the frontend and inference runtime dependencies in separate terminals:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
```

```powershell
cd backend/skillcam-inference
npm ci
```

`frontend/.env` defaults to `VITE_API_URL=http://localhost:8000/api`; keep the host consistent with the browser URL (`localhost` vs `127.0.0.1`) so session cookies are sent correctly. The browser session is held in an HttpOnly cookie, with CSRF protection. In `backend/.env`, keep `SANCTUM_STATEFUL_DOMAINS` and `CORS_ALLOWED_ORIGINS` aligned with the frontend origin. Set `GEMINI_API_KEY` to test Gemini Video VLM, `SKILLCAM_NODE_BINARY` only if `node` is not resolvable from the queue worker's PATH, and `MYSQLDUMP_BINARY` only if Admin export cannot locate `mysqldump` automatically. Never commit real secrets.

### Start the application

Keep three terminals running:

```powershell
cd backend
php artisan serve
```

```powershell
cd backend
php artisan queue:work database --queue=default --timeout=600 --tries=3
```

```powershell
cd frontend
npm run dev
```

Open <http://localhost:5173>. The queue worker is required for queued video inference; the API and frontend can run without it, but assessment processing will remain queued. `/api/maintenance-status` can be used to inspect the public maintenance state and `/api/ping` to check API availability.

## Local demo accounts

`php artisan db:seed` creates demo accounts with password `password`, including:

| Role | Email |
| --- | --- |
| Superadmin | `admin@skillforce.test` |
| Company | `company@skillforce.test` |
| Student | `student@skillforce.test` |
| Student | `student2@skillforce.test` |

These are public development credentials only. Do not reuse them in any shared or production environment. The seeder also contains additional named demo/live-testing identities; review `backend/database/seeders/UserSeeder.php` before using it outside a disposable local database.

## Product capabilities (implementation overview)

- **Superadmin:** overview, user status management, global AI model and assessment-module administration, global maintenance mode, and filtered platform SQL export.
- **Company:** company profile and dashboard, vacancies, candidate/resume/assessment review, company AI models and assessment modules, workers, client orders and assignments, task reviews, expense claims/payments, credentials, and company-scoped CSV ZIP export.
- **Student:** profile, vacancies and applications, resume, SkillCam consent and practical assessments, assigned work/progress/proof submission, expense claims, reviews, and portfolio/credentials.
- **Assessment engines:** Teachable Machine frame inference and Gemini Video VLM are configurable capabilities; not every assessment uses both engines. Single-action and sequential SOP scoring rules differ. See [API reference](docs/api.md) and [testing readiness](docs/testing-readiness.md).

This is an implementation inventory, not a statement that all flows are already acceptance-tested.

## Useful commands

```powershell
# Backend test suite (uses backend/phpunit.xml; configure the test database first)
cd backend
php artisan test

# Frontend static checks / production build
cd frontend
npm run lint
npm run build

# SkillCam inference runtime tests
cd backend/skillcam-inference
npm test
```

## Documentation map

- [Documentation index](docs/README.md)
- [API reference](docs/api.md)
- [Database schema guide](docs/database.md) — migrations in `backend/database/migrations/` are authoritative.
- [UI guide](docs/ui-guide.md)
- [Testing readiness and remaining validation](docs/testing-readiness.md)
- [Backend setup](backend/README.md)
- [Frontend setup](frontend/README.md)

## Development workflow

Use a task-specific branch from the team's current integration branch. Keep secrets and local `.env` files untracked. For a documentation-only change, use a `docs/...` branch; for application changes, use the team's agreed feature branch convention. Review and test changes before opening a PR. Do not push or merge unless explicitly requested by the repository owner.
