# FoodBridge

FoodBridge is a React + Vite application with a Python FastAPI backend for connecting surplus-food donors with receiver organisations such as orphanages, ashramas, NGOs, old-age homes and community kitchens in Karnataka.

## Current architecture

- **Frontend:** React + Vite.
- **Backend:** FastAPI REST API in `backend/app/main.py`.
- **Storage:** In-memory Python dictionaries only. No database is configured or required for this demo.
- **Authentication:** Backend-issued bearer tokens; passwords are hashed with Python's scrypt. Role checks are enforced by the API.
- **GPS:** Browser geolocation captures coordinates during registration and sends them to the backend.
- **Shared demo data:** Donor, receiver and admin actions use the same running API process, so different browsers can see the same records while that process remains running.

**Important:** In-memory records and sessions are erased whenever the backend restarts or redeploys. Run a single backend instance for this demo; multiple instances will have separate memory and will not share records. This is a demonstration backend, not production-ready persistence.

## Run locally

Use Node.js 22 or later and Python 3.11 or later.

### 1. Start the backend

From the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Set an administrator account before starting the API:

```bash
export ADMIN_EMAIL="admin@example.com"
export ADMIN_PASSWORD="choose-a-long-unique-password"
export FRONTEND_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

Check the API at:

- Health: http://localhost:8000/health
- Interactive API docs: http://localhost:8000/docs

### 2. Start the frontend

In a second terminal from the repository root:

```bash
npm install
cp .env.example .env
npm run dev
```

The frontend uses `VITE_API_BASE_URL=http://localhost:8000` by default. Open http://localhost:5173.

## Demo workflow

1. Register a donor account in one browser.
2. Register a receiver organisation in another browser or private window.
3. Sign in as the admin using the `ADMIN_EMAIL` and `ADMIN_PASSWORD` configured on the backend.
4. Approve the receiver organisation.
5. Sign in as the receiver and submit a food requirement.
6. Sign in as the donor and publish a food donation.
7. As admin, update the donation status.

All clients must point to the same backend URL. The data is shared by that running backend process, not stored in each browser.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | API health |
| POST | `/api/auth/register` | Register donor or receiver |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Revoke current in-memory session |
| GET | `/api/auth/me` | Current account |
| GET | `/api/receivers` | Public verified receiver directory |
| GET | `/api/admin/receivers/pending` | Admin: pending receiver queue |
| POST | `/api/admin/receivers/{id}/approve` | Admin: approve receiver |
| GET / POST | `/api/donations` | List / create donations |
| PATCH | `/api/admin/donations/{id}?status=Delivered` | Admin: update donation status |
| GET / POST | `/api/requests` | List / create receiver food requests |
| GET | `/api/admin/summary` | Admin: impact summary |

Protected endpoints require `Authorization: Bearer <token>`. The API validates the role on the server; the old public client-side Admin demo shortcut has been removed.

## Deploying

Deploy the backend and frontend separately.

### Backend

A simple option is Render. Create a Python web service from this repository with:

- Root directory: repository root
- Build command: `pip install -r backend/requirements.txt`
- Start command: `uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT`
- Health check path: `/health`

Set these backend environment variables in the hosting dashboard:

- `ADMIN_EMAIL`: administrator email
- `ADMIN_PASSWORD`: a strong unique administrator password
- `FRONTEND_ORIGINS`: the exact frontend origin, for example `https://your-app.vercel.app`

Keep the admin password only in the backend host's secret environment settings. Never put it in a `VITE_*` variable or commit it to Git.

### Frontend

Import `Tejakm94/save_food` into Vercel and select branch `feature/live-gps-registration`. Configure:

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://<your-backend-host>`

After deploying the frontend, add its exact `https://...` origin to the backend's `FRONTEND_ORIGINS` and redeploy/restart the backend.

## Limitations and production checklist

- No database by design. Restarting the backend clears users, sessions, donations and requests.
- Use one backend instance only for this in-memory demo.
- No automated donor/receiver matching, payment processing, notifications, OTP delivery confirmation or live map tracking.
- GPS is captured at registration; this is not continuous delivery tracking.
- Before real-world use, add durable storage, session expiry/rotation, rate limiting, email/phone verification, password reset, audit logs, secure deployment configuration, monitoring, backups, data retention controls and food-safety procedures.
- The admin account is bootstrapped from backend environment variables at process startup. If those variables are absent, no admin account is created.
