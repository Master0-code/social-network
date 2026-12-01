# Orbit frontend

React + Vite frontend based on the Orbit interface.

Local: copy `.env.example` to `.env.local`, set `VITE_API_BASE_URL=http://127.0.0.1:8000`, run `npm install` and `npm run dev`.

Connected endpoints: GET /api/auth/me/, POST /api/auth/register/, POST /api/auth/login/, POST /api/auth/logout/, GET /api/auth/csrf/.

The current backend does not implement posts, likes, comments, bookmarks, groups, or messaging yet. Those screens must be connected when those APIs are implemented.

Vercel Root Directory: `front-end`; Build Command: `npm run build`; Output Directory: `dist`; Environment Variable: `VITE_API_BASE_URL` set to the deployed Django HTTPS origin.
