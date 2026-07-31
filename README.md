# Rescue Board API

Small backend that stores NGO/volunteer signup accounts in MongoDB, so the
frontend never holds database credentials.

## ⚠️ First: rotate your MongoDB password

The connection string shared earlier had the real username and password in
it, in plain text, in a chat. Treat that password as compromised:

1. In MongoDB Atlas → **Database Access** → edit the user → **Edit Password**
   → generate a new one.
2. Use the *new* connection string only inside `.env` on your server —
   never in frontend code, never pasted into a chat or committed to a
   public repo.
3. In Atlas → **Network Access**, add the IP address of wherever you deploy
   this (or `0.0.0.0/0` for "allow from anywhere" while testing — tighten
   this once you have a fixed hosting IP).

## Setup

```bash
cd server
cp .env.example .env
# edit .env and paste in your NEW connection string
npm install
npm start
```

The API will run on `http://localhost:4000`.

## Endpoints

| Method | Path                 | Body                                                        | Notes                          |
|--------|----------------------|---------------------------------------------------------------|---------------------------------|
| POST   | `/api/auth/signup`   | `{ role, name, orgName, city, phone, email, password, lat, lng }` | Creates an account              |
| POST   | `/api/auth/login`    | `{ email, password }`                                          | Verifies credentials            |
| GET    | `/api/users`         | —                                                               | List accounts (no passwords)    |
| GET    | `/api/users/:id`     | —                                                               | Fetch one account (no password) |
| GET    | `/api/health`        | —                                                               | Health check                    |

Passwords are hashed with bcrypt before being stored — the plain password
is never saved, and password hashes are never sent back to the browser.

## Deploying

Any Node host works (Render, Railway, Fly.io, a small VPS, etc.). In short:

1. Push this `server/` folder to its own repo, or deploy it as-is.
2. In your hosting provider's dashboard, set environment variables:
   - `MONGODB_URI` — your real (rotated) connection string
   - `PORT` — usually set automatically by the host
   - `ALLOWED_ORIGINS` — the domain(s) the frontend is served from
3. Once deployed, copy the public URL (e.g. `https://rescue-board-api.onrender.com`)
   and paste it into `API_BASE_URL` near the top of the frontend's
   `<script>` tag in `rescue-board.html`.

## What this does and doesn't cover

- **Covered:** account signup/login data (NGOs & volunteers) now lives in
  MongoDB instead of the artifact's built-in storage.
- **Not covered (still using the frontend's built-in storage):** lost/injured/rescue
  reports and nearby-volunteer alerts. Those can be moved to MongoDB the
  same way later — same pattern, a `Report` model and a couple more routes
  — if you want that too.
