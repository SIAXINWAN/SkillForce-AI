# Frontend (React + Vite)

Talentry's browser application is built with React 19, Vite, React Router, TanStack Query, and Axios. It includes public pages plus student, company, and superadmin workspaces.

## Setup

Requirements: Node.js 24 and npm. From this directory:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

The local `.env.example` sets `VITE_API_URL=http://localhost:8000/api`. Keep the hostname consistent with the frontend origin (`localhost` vs `127.0.0.1`) so the browser can send the Sanctum session cookie. The shared client requests Laravel's CSRF cookie before state-changing API requests. Start the backend separately (see [backend setup](../backend/README.md)). Vite serves the app at <http://localhost:5173> by default.

## Available scripts

```powershell
npm run dev      # local Vite development server
npm run lint     # ESLint
npm run build    # production bundle
npm run preview  # serve the last production build locally
```

## Integration notes

- API calls should use the shared API client in `src/api/client.js` so authentication, API base URL, and common error handling remain consistent.
- Role-protected routes and maintenance handling are frontend presentation/control-flow; the API remains responsible for authentication and authorization.
- Visual assessment engine behavior is selected by the assessment configuration. Teachable Machine can score sampled frames; Gemini Video VLM evaluates video context where configured. Review the backend reference for authoritative score details.
- The first-party app uses an HttpOnly session cookie; it does not store an auth bearer token in localStorage/sessionStorage. Keep credentialed CORS and Sanctum stateful domains aligned with the exact frontend origin.
- Do not put server-only secrets (for example, `GEMINI_API_KEY`) in `VITE_*` variables: Vite values are exposed to the browser bundle.

See [UI guide](../docs/ui-guide.md), [API reference](../docs/api.md), and [testing readiness](../docs/testing-readiness.md).
