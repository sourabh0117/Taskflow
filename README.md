# TaskFlow

MERN project and task management application.

## Requirements
Node.js 20.19+ or 22.12+, and a MongoDB Atlas cluster.

## Setup
```bash
(cd server && npm install && cp -n .env.example .env)
(cd client && npm install)
```
Then set `MONGODB_URI` and `JWT_SECRET` in `server/.env` (`.env.example` shows how to generate
the secret). In Atlas, create a database user and add your IP
address under **Network Access**.

## Run (two terminals)
```bash
cd server && npm run dev    # API on http://localhost:5001
cd client && npm run dev    # UI  on http://localhost:5173
```
Health check: `curl -i http://localhost:5173/api/health`

## Authentication API
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }`: create an account and sign in |
| POST | `/api/auth/login` | `{ email, password }`: sign in |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Current user (401 if signed out) |

The session is a JWT in an `httpOnly` cookie. Logout removes the cookie; the token itself stays
valid until it expires, as there is no server-side revocation.

## Test and build
Server tests use an in-memory MongoDB; the first run downloads its binary.

```bash
(cd server && npm test)
(cd client && npm test && npm run build)
```

## Layout
```
client/src/  api/  auth/  components/  pages/  App.jsx  main.jsx
server/src/  config/  models/  validators/  routes/  controllers/  middleware/  utils/  app.js  server.js
```
