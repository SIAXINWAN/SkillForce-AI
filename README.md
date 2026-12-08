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

Open http://localhost:5173 in your browser.
If the setup is successful, you will see the **SkillForce-AI Login Page**.

## Daily Startup

1. Click **Start All** in Laragon.
2. Terminal 1: `cd backend` → `php artisan serve`
3. Terminal 2: `cd frontend` → `npm run dev`
4. Terminal 3: `cd backend` → `php artisan queue:work database --queue=default --timeout=600 --tries=3`

Keep the queue worker running while using SkillCam. Video evaluations are stored in the database queue and continue after the student leaves or closes the assessment page. Reopening the page reloads the saved status and result.

## Common Issues

- **Frontend shows Network Error:** The backend `php artisan serve` is not running.
- **SkillCam stays on Processing:** Make sure Terminal 3's Laravel queue worker is running; the browser does not perform the video evaluation.
- **Backend errors after pulling updates:** Run `composer install` and `php artisan migrate`.
- **Frontend errors after pulling updates:** Run `npm install`.

## Demo Accounts

For local development and testing, use the following accounts. The password for all demo accounts is `password`.

| Role        | Email                      | Password   |
|-------------|----------------------------|------------|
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

## 🛠️ Git Team Workflow (Strictly Follow)

⚠️ **CRITICAL RULE:** Never write code directly in the `main` or `develop` branches. All work MUST be done in a `feature/*` branch.

### 1. First-Time Clone (Only do this once)

```bash
# 1. Clone the repository
git clone https://github.com/SIAXINWAN/SkillForce-AI.git

# 2. Go into the project folder
cd SkillForce-AI

# 3. Switch to the develop branch (our main working base)
git checkout develop
```

_(After this, follow the "First-Time Setup" section to install Composer/npm dependencies and configure `.env`.)_

### 2. Daily Start (Do this EVERY time before you code)

Always make sure you have the latest code from the team before starting new work.

```bash
# 1. Switch back to the base branch
git checkout develop

# 2. Pull the latest updates from GitHub
git pull origin develop
```

### 3. Start a New Task (Create a Feature Branch)

Create a new branch for your specific task (e.g., `login-ui`, `user-profile`).

```bash
# Create and switch to your new feature branch
git checkout -b feature/your-task-name
```

Now you can open VS Code and start writing your code safely.

### 4. Finish & Push (Save Your Work)

Once your code is working and tested locally:

```bash
# 1. Stage all changes
git add .

# 2. Commit with a clear message
git commit -m "feat: complete login user interface"

# 3. Push YOUR branch to GitHub
git push -u origin feature/your-task-name
```

### 5. Create a Pull Request (PR)

1. Go to our [GitHub Repository](https://github.com/SIAXINWAN/SkillForce-AI).
2. You should see a **Compare & pull request** button. Click it.
3. Make sure the base and compare branches are correct:
   - **Base:** `develop` (NOT `main`)
   - **Compare:** `feature/your-task-name`
4. Leave a comment describing what you did.
5. Click **Create pull request**.
