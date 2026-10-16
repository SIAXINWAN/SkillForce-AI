# SkillForce AI

Structure: `backend/` = Laravel 12 API, `frontend/` = React + Vite.

## First-Time Setup (Follow in Order)

1. Install all tools listed in `VERSIONS.md` and confirm their versions.
2. Open Laragon and click **Start All**.
3. Run `git clone <repository-url>` and place the project in the Laragon `www` folder.

### Backend

```bash
cd backend
composer install
copy .env.example .env
php artisan key:generate
mysql -u root -e "CREATE DATABASE skillforce CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
php artisan migrate
php artisan db:seed
php artisan serve
```

### Frontend (Open a Separate Terminal)

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

## Verification

Open http://localhost:5173 in your browser. If you see `API status: pong`, the setup is successful.

## Daily Startup

1. Click **Start All** in Laragon.
2. Terminal 1: `cd backend` → `php artisan serve`
3. Terminal 2: `cd frontend` → `npm run dev`

## Common Issues

- **Frontend shows Network Error:** The backend `php artisan serve` is not running.
- **Backend errors after pulling updates:** Run `composer install` and `php artisan migrate`.
- **Frontend errors after pulling updates:** Run `npm install`.

## Demo Accounts

For local development and testing, use the following accounts. The password for all demo accounts is `password`.

| Role        | Email                      | Password   |
| ----------- | -------------------------- | ---------- |
| Super Admin | `admin@skillforce.test`    | `password` |
| Company     | `company@skillforce.test`  | `password` |
| Student     | `student@skillforce.test`  | `password` |
| Student     | `student2@skillforce.test` | `password` |

These credentials are for local development only. Do not use them in production.

## Development Rules

- Except for `User`, all other Models use `$guarded = []`.
- Controllers must use `$request->validated()` to save data. Never use `$request->all()` for database writes.

## Database Backup (Before Shutting Down)

- To prevent data loss in case of a MySQL crash or database corruption, export a database backup at the end of each development session before shutting down your laptop.
