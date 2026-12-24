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

## Projects API
All routes require a session. Each user sees only their own projects; another user's project returns 404.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/projects` | List. Query: `search`, `status`, `sort` |
| POST | `/api/projects` | Create |
| GET | `/api/projects/:id` | Read one |
| PATCH | `/api/projects/:id` | Update only the fields sent |
| DELETE | `/api/projects/:id` | Delete permanently |

| Field | Rules |
|---|---|
| `name` | Required, up to 100 characters |
| `description` | Up to 1000 characters; `""` clears it |
| `status` | `planned`, `active` (default) or `completed` |
| `dueDate` | `YYYY-MM-DD`; `""` or `null` clears it |

`sort` is `newest` (default), `oldest`, `name` or `dueDate` (undated last). `search` is a plain-text,
case-insensitive match on the name. There is no pagination yet.

## Tasks API
All routes require a session, and every query is limited to the signed-in user.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/tasks` | List with filters (below) |
| POST | `/api/tasks` | Create in one of your projects |
| GET | `/api/tasks/:id` | Read one |
| PATCH | `/api/tasks/:id` | Update only the fields sent |
| DELETE | `/api/tasks/:id` | Delete |

| Field | Rules |
|---|---|
| `project` | Required ID of your own project, otherwise 404 |
| `title` | Required, up to 150 characters |
| `description` | Up to 1000 characters; `""` clears it |
| `status` | `todo` (default), `in-progress`, `done` |
| `priority` | `low`, `medium` (default), `high` |
| `dueDate` | `YYYY-MM-DD`; `""` or `null` clears it |
| `completedAt` | Set by the server while `status` is `done`; ignored if sent |

List query: `project`, `status`, `priority`, `search` (plain text, on title), `overdue=true`
(unfinished and due before `today`), `today=YYYY-MM-DD` (your local date; defaults to the UTC date),
and `sort` = `newest` (default), `dueDate` (undated last) or `priority` (high first).

Deleting a project deletes its tasks first, then the project. This is not a transaction; if it
fails part-way, delete the project again.

## Test and build
Server tests use an in-memory MongoDB; the first run downloads its binary.

```bash
(cd server && npm test)
(cd client && npm test && npm run build)
```

## Layout
```
client/src/  api/  auth/  components/  hooks/  pages/  projects/  tasks/  App.jsx  main.jsx
server/src/  config/  models/  validators/  routes/  controllers/  middleware/  utils/  app.js  server.js
```
