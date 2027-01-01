# Operations CRM (Production Modular Monolith)

Production-grade full-stack implementation built from the reference prototype in [operations_crm/](operations_crm/README.md).

## Architecture Overview

| Layer | Technology | Hosting |
| :--- | :--- | :--- |
| **Backend API** | Node.js (≥20) + Express 5 + TypeScript + Drizzle ORM + Zod + `nodemon` | Render Web Service |
| **Database** | PostgreSQL (`DATABASE_URL`, SSL-ready) | Live managed Postgres (Neon / Aiven / Supabase) |
| **Frontend App** | React 19 + Vite + TypeScript + Material UI v7 + React Router + Zustand | Cloudflare Pages / Workers Static Assets (unlimited free static requests) |
| **Backend Cache** | None (zero-cache indexed PostgreSQL lookups for instant revocation) | — |

### Folder Structure

```text
crm/
├── operations_crm/        # Original HTML prototype (kept untouched as reference)
├── backend/               # Express 5 + Node.js + Drizzle ORM modular monolith
│   ├── nodemon.json       # Auto-restarts on TypeScript changes
│   ├── drizzle.config.ts
│   ├── tests/             # Unit tests for crypto, scrypt, RBAC, CSV safety & TAT
│   └── src/
│       ├── config/        # Zod env validation + permissions & 10 CRM buckets constants
│       ├── db/            # Drizzle pool, schema, SQL migrations & idempotent seed
│       ├── middlewares/   # auth, rbac, csrf, validate, rateLimit, stepUp, error, requestContext
│       ├── validators/    # Zod request schemas per domain
│       ├── services/      # Business logic (auth, session, token, audit, role, user, bucket, client, task, report)
│       ├── controllers/   # HTTP handlers
│       ├── routes/        # Versioned Express routers mounted at /api/v1
│       ├── utils/         # scrypt password hashing, SHA-256, cookies, CSV sanitizer, dates, permissions
│       ├── types/         # Express & auth type definitions
│       ├── app.ts         # Express app assembly (Helmet, CORS, cookies, CSRF)
│       └── server.ts      # HTTP listener & graceful shutdown
└── frontend/              # React 19 + Vite + Material UI + Zustand SPA
    ├── public/            # _redirects (Cloudflare SPA routing) + robots.txt
    └── src/
        ├── config/        # API base URL, constants, sidebar nav definitions
        ├── theme/         # Custom Material UI design system & hover animations
        ├── types/         # Shared API & CRM TypeScript interfaces
        ├── utils/         # apiClient (single-flight silent refresh + BroadcastChannel sync), formatters
        ├── services/      # Typed API service layer
        ├── stores/        # Zustand stores (auth, ui, meta, tasks, clients, reports)
        ├── hooks/         # usePermission, useDebounce
        ├── components/    # Reusable common, layout, tasks, clients & admin dialogs
        ├── pages/         # Login, Dashboard, Tasks, Checker Queue, Clients, Team, Reports, Settings, Roles, Employees, Audit Logs
        └── routes/        # AppRoutes & permission-aware ProtectedRoute
```

## Security Highlights

- **Single Admin, no sign-up:** Enforced via PostgreSQL partial unique indexes (`uniq_system_admin_role`, `uniq_single_system_admin`) and API guards. Initial Admin credentials are seeded from `backend/.env` and hashed with Node.js `scrypt` (random salt + `timingSafeEqual`).
- **Dual-token `HttpOnly` cookie auth:**
  - `opscrm_access`: 15-minute HS256 JWT (`HttpOnly`, `Path=/api/v1`).
  - `opscrm_refresh`: opaque 256-bit random token stored **only as SHA-256 hash** in PostgreSQL `refresh_sessions` (`HttpOnly`, `Path=/api/v1/auth`, rotates on every refresh, hard logout after 7 days).
- **Zero-lag revocation & theft detection:**
  - Every authenticated request checks `refresh_sessions.revoked_at`, `users.token_version`, `users.is_active`, and User-Agent fingerprint hash in PostgreSQL.
  - Refresh tokens rotate inside a `FOR UPDATE` row-locked transaction; reusing an old token immediately revokes the whole `family_id` and records `security.token_reuse_detected` in `audit_logs`.
- **CSRF + Cross-domain CORS:** Exact `FRONTEND_ORIGINS` allowlist with `credentials: true`, `Origin`/`Referer` verification, and mandatory `X-Requested-With: fetch` header on state-changing requests.
- **Step-up password checks:** Required for updating/deactivating roles, resetting employee passwords, deleting tasks, and exporting CSV reports (`POST /api/v1/reports/tasks-export`).
- **Maker–checker enforcement:** Both API logic and PostgreSQL `CHECK (checker_id IS NULL OR checker_id <> assignee_id)` block self-approval. Every decision is appended to immutable `task_reviews`.
- **CSV formula injection guard:** Exported cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'`.
- **UTC-first timestamps:** The backend stores and returns all timestamps in UTC ISO-8601 format; the React frontend converts them to each user's local browser timezone automatically.
- **Database SSL:** SSL mode is read directly from the `?sslmode=...` query parameter in `DATABASE_URL` (no separate `DATABASE_SSL` variable needed).

## Local Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL, a 64-char JWT_ACCESS_SECRET,
# and your ADMIN_USERNAME / ADMIN_INITIAL_PASSWORD.

# Apply migrations & seed (permissions, singleton Admin, 10 CRM buckets & activities)
npm run db:migrate
npm run db:seed

# Start with nodemon auto-restart
npm run dev
```

*(Tip: set `SEED_DEMO_DATA=true` in `.env` during local testing to create a demo Team Leader, 6 Employees, 6 Clients, and 6 sample tasks.)*

> **Windows + OneDrive note:** Bun `v1.2.3` can leave empty package directories when extracting inside OneDrive-synced folders. Use `npm install` inside OneDrive (or move the folder outside OneDrive if using Bun).

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`. In local dev, Vite proxies `/api` to `http://localhost:4000` so cookies work over `localhost` with zero cross-domain setup.

## Production Deployment (Cloudflare + Render + Neon/Aiven)

1. **PostgreSQL (Neon / Aiven / Supabase):** Copy the SSL `DATABASE_URL` and run `bun run db:migrate && bun run db:seed` against it.
2. **Backend (Render Web Service):**
   - Root Directory: `backend`
   - Build Command: `npm install && npm run build` (or `bun install && bun run build`)
   - Start Command: `npm start`
   - Env vars: `NODE_ENV=production`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `FRONTEND_ORIGINS=https://crm.yourdomain.com`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax` *(use `COOKIE_SAME_SITE=none` only if frontend & backend live on completely different registrable domains — note Safari/Brave may restrict third-party cookies, so a shared parent domain like `crm.yourdomain.com` + `api.crm.yourdomain.com` is strongly recommended).*
3. **Frontend (Cloudflare Pages / Static Assets):**
   - Root Directory: `frontend`
   - Build Command: `bun run build` (or `npm run build`)
   - Output Directory: `dist`
   - Env var: `VITE_API_BASE_URL=https://api.crm.yourdomain.com`
   - `public/_redirects` automatically handles React Router client-side routes.

## Scripts

- **Backend:** `dev` (nodemon), `build`, `start`, `typecheck`, `db:generate`, `db:migrate`, `db:push`, `db:seed`, `test:unit`
- **Frontend:** `dev`, `build`, `preview`, `typecheck`
