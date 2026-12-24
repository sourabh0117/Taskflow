# TaskFlow

A project and task management web application built with the MERN stack. Each user signs in, organises
work into projects, adds tasks with priorities and due dates, and follows progress on a dashboard.

## Problem it solves

Students and small-project owners track work across chats and notes, and miss deadlines. TaskFlow puts
projects, tasks and due dates in one place, and the dashboard shows what is overdue and what is due
next.

## Features

- **Accounts:** register, sign in and sign out, with the session kept in an `httpOnly` cookie.
- **Projects:** create, view, edit and delete; search by name, filter by status and sort. Project
  cards show task counts and a progress bar.
- **Tasks:** create, edit and delete; `todo` / `in-progress` / `done`, three priorities and optional
  due dates. Filter by project, status, priority or overdue, search by title and sort.
- **Board:** tasks in three columns (To do, In progress, Done) with counts. Drag a card or use its
  status dropdown to move it, and filter by project. If saving fails, the card moves back and shows
  an error.
- **Dashboard:** project and task totals, breakdowns by status and priority, overdue count,
  completion rate, the next 5 upcoming deadlines and the 5 newest tasks.
- **Privacy:** every user sees only their own projects and tasks.
- **Interface:** responsive layout, loading, error and empty states, success messages, delete
  confirmation, visible keyboard focus and a "Skip to content" link.

## Screenshots

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Projects

![Projects](docs/screenshots/projects.png)

### Tasks

![Tasks](docs/screenshots/tasks.png)

### Board

![Kanban board](docs/screenshots/board.png)

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 8, Tailwind CSS 4 |
| Backend | Node.js, Express 5, Zod 4 |
| Database | MongoDB Atlas, Mongoose 9 |
| Authentication | JSON Web Tokens in cookies, bcryptjs |
| Security | Helmet, express-rate-limit |
| Testing | `node:test`, Supertest, mongodb-memory-server |

The code is JavaScript with ES modules (no TypeScript).

## Architecture

### Folder structure

```
.
├── client/                React single-page app
│   ├── src/
│   │   ├── api/           fetch wrapper
│   │   ├── auth/          session state
│   │   ├── components/    shared UI and route guards
│   │   ├── hooks/
│   │   ├── notify/        success messages
│   │   ├── pages/         one component per screen, including the board
│   │   ├── projects/      project helpers
│   │   ├── tasks/         task and board helpers
│   │   ├── App.jsx        routes
│   │   ├── main.jsx
│   │   └── index.css
│   ├── tests/
│   ├── index.html
│   └── vite.config.js     dev server and /api proxy
├── server/                Express API
│   ├── src/
│   │   ├── config/        environment and database
│   │   ├── controllers/   request handlers
│   │   ├── middleware/    auth, validation, rate limits, errors, client serving
│   │   ├── models/        User, Project, Task
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── validators/    Zod schemas
│   │   ├── app.js         builds the Express app
│   │   └── server.js      connects to MongoDB and listens
│   └── tests/
└── docs/
    └── API.md             API reference
```

### Request flow

In development the Vite server forwards `/api` to Express. In production Express serves both the built
client and the API from one origin.

```mermaid
flowchart TD
    A["React page"] -->|"fetch /api/..."| B["Vite proxy in development, same origin in production"]
    B --> C["Helmet security headers"]
    C --> D["Rate limiter: login and register only"]
    D --> E["JSON body parser (20 KB) and cookie parser"]
    E --> F["Router"]
    F --> G["requireAuth on protected routes"]
    G --> H["Zod validation"]
    H --> I["Controller"]
    I --> J["Mongoose model"]
    J --> K[("MongoDB Atlas")]
    I --> L["JSON response"]
    D -.->|"429"| X["Central error handler"]
    E -.->|"400 or 413"| X
    G -.->|"401"| X
    H -.->|"400"| X
    I -.->|"404, 409 and others"| X
```

### Data model

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER ||--o{ TASK : owns
    PROJECT ||--o{ TASK : contains

    USER {
        ObjectId _id PK
        string name "2 to 50 characters"
        string email UK "stored in lowercase"
        string passwordHash "bcrypt, hidden from queries by default"
        date createdAt
        date updatedAt
    }
    PROJECT {
        ObjectId _id PK
        ObjectId owner FK "User"
        string name "up to 100 characters"
        string description "up to 1000 characters"
        string status "planned, active (default) or completed"
        date dueDate "optional"
        date createdAt
        date updatedAt
    }
    TASK {
        ObjectId _id PK
        ObjectId owner FK "User"
        ObjectId project FK "Project"
        string title "up to 150 characters"
        string description "up to 1000 characters"
        string status "todo (default), in-progress or done"
        string priority "low, medium (default) or high"
        date dueDate "optional"
        date completedAt "set by the server"
        date createdAt
        date updatedAt
    }
```

- Due dates are calendar dates, stored as midnight UTC.
- `completedAt` is set when a task becomes `done` and cleared when it leaves that status.
- Deleting a project deletes its tasks. The application does this, not the database.

## Setup from a fresh clone

### Prerequisites

- **Node.js 22.12 or newer**, with npm. The project was tested with Node 26.13.1.
- A **MongoDB Atlas** account (the free tier is enough).
- Git.

### 1. Clone and install

```bash
git clone https://github.com/sourabh0117/Taskflow.git taskflow
cd taskflow
(cd server && npm ci)
(cd client && npm ci)
```

### 2. Set up MongoDB Atlas

1. Create a cluster.
2. Create a database user with a username and password.
3. Under **Network Access**, add your IP address.
4. Copy the connection string for drivers, and add the database name `/taskflow` before the `?`.
   URL-encode special characters in the password (`@` becomes `%40`, `#` becomes `%23`).

### 3. Environment variables

```bash
cp server/.env.example server/.env
```

Edit `server/.env`. Never commit this file.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | none | Atlas connection string |
| `JWT_SECRET` | Yes | none | Signs session tokens; at least 32 characters |
| `NODE_ENV` | No | `development` | `development`, `test` or `production` |
| `PORT` | No | `5001` | API port |
| `JWT_EXPIRES_IN_DAYS` | No | `7` | Session length, 1 to 30 |
| `TRUST_PROXY` | No | `0` | Number of reverse proxies in front of the server, 0 to 5 |

Generate a secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

The server checks these values at startup and stops with a message naming any variable that is wrong.

The client needs no environment file. If you change `PORT`, copy `client/.env.example` to
`client/.env` and set `API_PROXY_TARGET` to the new API address.

### 4. Run in development

Use two terminals, both starting in the project root:

```bash
cd server && npm run dev    # API on http://localhost:5001
```

```bash
cd client && npm run dev    # app on http://localhost:5173
```

Open http://localhost:5173 and register an account. `http://localhost:5173/status` shows whether the
API and database are connected.

## Test and build

From the project root:

```bash
(cd server && npm test)         # API tests
(cd client && npm test)         # client logic tests
(cd client && npm run build)    # production build in client/dist
```

The server tests use a temporary in-memory MongoDB, so they need neither Atlas nor a `.env` file. The
first run downloads a MongoDB binary and needs an internet connection.

## Production build

Express serves the built client and the API from one port:

```bash
(cd client && npm ci && npm run build)
(cd server && npm ci && NODE_ENV=production npm start)    # http://localhost:5001
```

The `NODE_ENV=production` prefix is for macOS, Linux and Git Bash.

- `server/.env`, or the host's environment, must still provide `MONGODB_URI` and `JWT_SECRET`.
- The session cookie is `Secure` in production, so a deployed site needs HTTPS. To try production mode
  on your own computer, use Chrome: some browsers refuse `Secure` cookies over plain HTTP.
- Behind a reverse proxy, set `TRUST_PROXY` to the number of proxies (often `1`). Otherwise all
  visitors share one rate limit.

## API summary

Full request and response details are in [docs/API.md](docs/API.md).

| Method | Path | Sign-in | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Server and database status |
| POST | `/api/auth/register` | No | Create an account and sign in |
| POST | `/api/auth/login` | No | Sign in |
| POST | `/api/auth/logout` | No | Clear the session cookie |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/dashboard/stats` | Yes | Totals, upcoming and recent tasks |
| GET | `/api/projects` | Yes | List, search, filter and sort projects |
| POST | `/api/projects` | Yes | Create a project |
| GET | `/api/projects/:id` | Yes | Read a project |
| PATCH | `/api/projects/:id` | Yes | Update a project |
| DELETE | `/api/projects/:id` | Yes | Delete a project and its tasks |
| GET | `/api/tasks` | Yes | List, search, filter and sort tasks |
| POST | `/api/tasks` | Yes | Create a task |
| GET | `/api/tasks/:id` | Yes | Read a task |
| PATCH | `/api/tasks/:id` | Yes | Update a task |
| DELETE | `/api/tasks/:id` | Yes | Delete a task |

## Security decisions

| Decision | Reason |
| --- | --- |
| JWT in an `httpOnly`, `SameSite=Lax` cookie, `Secure` in production | JavaScript cannot read the token, and the browser does not send it on cross-site POST requests. There is no separate CSRF token. |
| Token algorithm fixed to HS256 | A token cannot choose how it is verified. |
| Passwords hashed with bcrypt (12 rounds), limited to 72 bytes | bcrypt ignores anything longer. |
| Same message and similar timing for a wrong email or password at login | Login does not reveal which accounts exist. |
| Every query is filtered by the signed-in user | Another user's item returns the same `404` as a missing one. |
| Zod validates input and drops unknown fields | A client cannot set `owner` or `completedAt`. |
| Search text is escaped and null bytes are rejected | Input is matched literally and cannot break the database query. |
| 10 failed logins per 15 minutes and 20 registrations per hour, per IP | Slows password guessing and bulk sign-ups. |
| Helmet headers, including a content security policy | Limits what a page may load and run. |
| JSON bodies limited to 20 KB | Rejects oversized requests. |
| Error responses carry no stack traces; server errors give a generic message | Internal details stay on the server. |
| Secrets come from the environment; `.env` files are ignored by Git | No credentials in the repository. |

## Testing

| Suite | Tests | What it covers |
| --- | --- | --- |
| Server (`server/tests`) | 134 | Authentication, project and task CRUD, validation, isolation between users, search, filters and sorting, cascade delete, dashboard figures, rate limiting, security hardening, environment checks and production client serving |
| Client (`client/tests`) | 36 | The request wrapper, session loading and expiry, redirects, project and task form and query helpers, and board grouping and move logic |

All 170 tests passed, and the client build succeeded, when this README was written.

## Known limitations

- Signing out removes the cookie, but the token itself stays valid until it expires.
- Rate-limit counters are held in memory: they reset on restart and are not shared between servers.
- Project and task lists have no pagination.
- Deleting a project is not a transaction. If it fails part-way, delete the project again.
- Registration reports that an email is already registered, so it reveals that the account exists.
- There is no password reset, email verification or account editing.
- Projects cannot be shared between users.
- Drag and drop on the board doesn't work on most touch screens. Use the status dropdown there.
- If the session expires while a form is being saved, the unsaved changes are lost.
- The repository has no automated browser or React component tests.

## Future improvements

- Pagination for projects and tasks.
- Server-side token revocation.
- A shared rate-limit store, such as Redis.
- A database transaction for project deletion.
- Password reset and email verification.
- Shared projects with member roles.
- Browser and component tests, run automatically on each push.

## AI tool usage

| Tool | Used for |
| --- | --- |
| Claude Code | Main implementation |
| ChatGPT and Claude | Guidance and prompt planning |
| Code0 | The five activities below |

### 1. Architecture and implementation plan

- **Task:** produce an architecture and implementation plan. Planning only.
- **How it helped:** set out the design in one document: architecture, folder structure, database
  schemas, REST API, authentication, frontend, validation, error handling, security, testing and a
  roadmap.
- **What I independently verified:** I read the plan and approved it.
- **Files affected:** none in the project.
- **Outcome:** an approved architecture and implementation plan.

![Code0 planning](docs/screenshots/codezero-plan.png)

### 2. Security review

- **Task:** read-only security review of `server/src`, covering authentication, ownership checks,
  validation, rate limiting and error handling.
- **How it helped:** it found two inputs that made the API answer `500`, among other findings.
- **What I independently verified:** I reproduced by hand the new behaviour for the two findings that
  were fixed.
- **Files affected:** none (read-only).
- **Outcome:** no critical or high severity issues, and 10 findings. Two of them were fixed in the
  next activity.

![Code0 security review](docs/screenshots/codezero-review.png)

*Screenshot taken while the review was running.*

### 3. Test-first fix of two findings

- **Task:** fix two of the review findings, writing the tests first.
- **How it helped:** three new tests showed both bugs (`500`) before the code was changed, and now
  guard against them returning.
- **What I independently verified:** `curl` with a malformed cookie returned `401`, and a search
  containing a null byte, tried in the browser, returned "Validation failed".
- **Files affected (5):**
  - `server/src/middleware/auth.middleware.js`
  - `server/src/validators/common.schema.js`
  - `server/tests/auth.test.js`
  - `server/tests/projects.test.js`
  - `server/tests/tasks.test.js`
- **Outcome:** a malformed cookie returns `401`, a null byte in a search returns `400`, and all 134
  server tests passed.

![Code0 test-first fix](docs/screenshots/codezero-fix.png)

### 4. API documentation

- **Task:** write an API reference.
- **How it helped:** documented every endpoint, with its rules and errors, in one place.
- **What I independently verified:** a request to `/api/projects` without signing in returned `401`,
  as documented.
- **Files affected:** `docs/API.md`.
- **Outcome:** a reference covering all 16 endpoints.

### 5. Kanban board

- **Task:** add a Kanban board for tasks, changing only the client. I approved a plan before Code0
  built it on its own branch, `code0/taskflow-kanban-board`.
- **How it helped:** added a view of tasks by status, using the existing API, with no server changes
  or new packages.
- **What I independently verified:** I dragged cards in the browser. With the server stopped, a moved
  card went back and showed an error.
- **Files affected (8, all under `client/`):**
  - New: `src/pages/BoardPage.jsx`, `src/tasks/board.js`, `src/components/Select.jsx`,
    `tests/board.test.js`
  - Changed: `src/App.jsx`, `src/components/AppLayout.jsx`, `src/components/TaskCard.jsx`,
    `src/components/TaskList.jsx`
- **Outcome:** the board at `/board`, with 9 new client tests.
