# Development Runtime Requirements

This project uses dependency ranges declared in `backend/composer.json`, `frontend/package.json`, and `backend/skillcam-inference/package.json`, with lockfiles defining the reproducible installed versions. Do not treat old workstation patch versions as strict requirements unless a CI/deployment configuration explicitly pins them.

## Supported project baseline

| Tool | Project requirement / source of truth |
| --- | --- |
| PHP | `^8.2` (`backend/composer.json`) |
| Laravel | `^12.0` (`backend/composer.json`) |
| Database | MySQL; use MySQL 8 for the documented local setup and test database |
| Composer | Composer 2 recommended; use `composer.lock` for dependency resolution |
| Node.js | Node.js 24 recommended for frontend and inference runtime |
| npm | Use the npm bundled with the selected Node installation; `npm ci` follows each package lockfile |
| Frontend | React `^19.2.8`, React Router `^7.18.4`, Vite `^8.3.0` (see `frontend/package.json`) |
| SkillCam runtime | Node ESM + TensorFlow.js `^4.22.0` (see `backend/skillcam-inference/package.json`) |
| Local stack | Laragon is the team's Windows development option, not an application runtime dependency |

## Local environment checks (PowerShell)

```powershell
php -v
composer --version
mysql --version
node -v
npm -v
git --version
where.exe php
where.exe node
where.exe npm
```

If multiple PHP/Node installations are on `PATH`, make sure the intended Laragon/Node binaries are selected. The queue worker must also be able to resolve Node; configure `SKILLCAM_NODE_BINARY` in `backend/.env` if needed.

## Optional integrations and extensions

- PHP `zip` extension: Company ZIP export.
- MySQL `mysqldump` client: Admin database SQL export; `MYSQLDUMP_BINARY` can point to a non-standard executable path.
- `GEMINI_API_KEY`: required to exercise Gemini Video VLM assessments; keep it server-side in `backend/.env`.

Use the lockfiles when installing dependencies (`composer install`, `npm ci`). Update version documentation when requirements or CI runtime pins change.
