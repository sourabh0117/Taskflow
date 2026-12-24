# TaskFlow API

All endpoints are under `/api`. Requests and responses are JSON. All example data below is made up.

## Contents

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | [`/api/health`](#get-apihealth) | No | Server and database status |
| POST | [`/api/auth/register`](#post-apiauthregister) | No | Create an account and sign in |
| POST | [`/api/auth/login`](#post-apiauthlogin) | No | Sign in |
| POST | [`/api/auth/logout`](#post-apiauthlogout) | No | Clear the session cookie |
| GET | [`/api/auth/me`](#get-apiauthme) | Yes | Current user |
| GET | [`/api/dashboard/stats`](#get-apidashboardstats) | Yes | Totals and recent tasks |
| GET | [`/api/projects`](#get-apiprojects) | Yes | List projects |
| POST | [`/api/projects`](#post-apiprojects) | Yes | Create a project |
| GET | [`/api/projects/:id`](#get-apiprojectsid) | Yes | Read a project |
| PATCH | [`/api/projects/:id`](#patch-apiprojectsid) | Yes | Update a project |
| DELETE | [`/api/projects/:id`](#delete-apiprojectsid) | Yes | Delete a project and its tasks |
| GET | [`/api/tasks`](#get-apitasks) | Yes | List tasks |
| POST | [`/api/tasks`](#post-apitasks) | Yes | Create a task |
| GET | [`/api/tasks/:id`](#get-apitasksid) | Yes | Read a task |
| PATCH | [`/api/tasks/:id`](#patch-apitasksid) | Yes | Update a task |
| DELETE | [`/api/tasks/:id`](#delete-apitasksid) | Yes | Delete a task |

## Conventions

### Authentication

Registering or logging in sets a session cookie named `taskflow_token`. Send it with every request marked "Auth: required".

- The cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` when the server runs in production.
- The session lasts `JWT_EXPIRES_IN_DAYS` (default 7, between 1 and 30).
- A missing, invalid or expired token, or one for a deleted account, returns `401`.
- Users can only see and change their own projects and tasks. Another user's item returns the same `404` as a missing one.

### Request bodies and query strings

- Send bodies as `Content-Type: application/json`, at most 20 KB.
- Unknown body and query fields are ignored.
- A documented query parameter given more than once is rejected with `400`.

### Data types

- **IDs** are 24-character hexadecimal strings.
- **Calendar dates** (`dueDate`, `today`) are `YYYY-MM-DD`.
- **Timestamps** (`createdAt`, `updatedAt`, `completedAt`) are ISO 8601 in UTC.

### Errors

Errors have this shape:

```json
{ "success": false, "message": "Validation failed", "errors": { "name": "Name is required" } }
```

`errors` appears only for field-level problems, with one message per field. A problem with the body as a whole uses the key `body`.

These can occur on any endpoint, so they are not repeated below:

| Status | When | `message` |
| --- | --- | --- |
| 400 | The JSON body is malformed | `Malformed JSON in request body` |
| 413 | The body is over 20 KB | `request entity too large` |
| 415 | The body uses an unsupported charset or content encoding | Describes the unsupported value |
| 500 | Unexpected server error | `Internal server error` |

An unknown API path returns `404` with a message such as `Route not found: GET /api/nope`. Under `/api/projects`, `/api/tasks` and `/api/dashboard`, an unauthenticated request gets `401` first.

---

## Health

### GET /api/health

**Auth:** none. **Body:** none. **Query:** none.

**200**

```json
{
  "success": true,
  "status": "ok",
  "database": "connected",
  "uptime": 3621,
  "timestamp": "2027-03-10T09:15:00.000Z"
}
```

`uptime` is in seconds.

**Errors**

| Status | When |
| --- | --- |
| 503 | The database is not connected. The body has `"success": false`, `"status": "degraded"`, `"database": "disconnected"`, plus `uptime` and `timestamp`. |

---

## Auth

### POST /api/auth/register

Creates an account and sets the session cookie.

**Auth:** none. **Query:** none.

**Rate limit:** 20 attempts per hour per IP, successful or not.

**Body**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `name` | string | Yes | Trimmed, 2–50 characters |
| `email` | string | Yes | Trimmed and lowercased, valid address, at most 254 characters |
| `password` | string | Yes | At least 8 characters, at most 72 bytes, not trimmed |

```json
{ "name": "Priya Example", "email": "priya@example.com", "password": "made-up-passphrase" }
```

**201** (with `Set-Cookie: taskflow_token=…`)

```json
{
  "success": true,
  "user": {
    "id": "665f1c2a9b1e4a0012a1b001",
    "name": "Priya Example",
    "email": "priya@example.com",
    "createdAt": "2027-03-01T10:00:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | Validation failed |
| 409 | `An account with this email already exists` (`errors.email`: `This email is already registered`) |
| 429 | `Too many registration attempts. Try again in 60 minutes.` |

### POST /api/auth/login

Signs in and sets the session cookie.

**Auth:** none. **Query:** none.

**Rate limit:** 10 failed attempts per 15 minutes per IP. Successful logins do not count.

**Body**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `email` | string | Yes | Trimmed and lowercased, valid address, at most 254 characters |
| `password` | string | Yes | Not empty, at most 72 bytes |

```json
{ "email": "priya@example.com", "password": "made-up-passphrase" }
```

**200** (with `Set-Cookie: taskflow_token=…`)

```json
{
  "success": true,
  "user": {
    "id": "665f1c2a9b1e4a0012a1b001",
    "name": "Priya Example",
    "email": "priya@example.com",
    "createdAt": "2027-03-01T10:00:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | Validation failed |
| 401 | `Invalid email or password` |
| 429 | `Too many login attempts. Try again in 15 minutes.` |

The registration and login limits are counted in memory, so they reset when the server restarts. Limited endpoints send `RateLimit` and `RateLimit-Policy` headers, and a `429` also sends `Retry-After`.

### POST /api/auth/logout

Clears the session cookie. It succeeds even without a session. The token itself is not revoked and stays valid until it expires.

**Auth:** none. **Body:** none. **Query:** none.

**200**

```json
{ "success": true }
```

**Errors:** only the common ones.

### GET /api/auth/me

**Auth:** required. **Body:** none. **Query:** none.

**200**

```json
{
  "success": true,
  "user": {
    "id": "665f1c2a9b1e4a0012a1b001",
    "name": "Priya Example",
    "email": "priya@example.com",
    "createdAt": "2027-03-01T10:00:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 401 | `Authentication required` |

---

## Dashboard

### GET /api/dashboard/stats

Totals for your projects and tasks.

**Auth:** required. **Body:** none.

**Query**

| Parameter | Required | Rules |
| --- | --- | --- |
| `today` | No | Your local date, `YYYY-MM-DD`. Defaults to the current UTC date. Used for `overdue` and `upcoming`. |

`GET /api/dashboard/stats?today=2027-03-10`

**200**

```json
{
  "success": true,
  "stats": {
    "projects": { "total": 2, "byStatus": { "planned": 1, "active": 1, "completed": 0 } },
    "tasks": {
      "total": 3,
      "byStatus": { "todo": 1, "in-progress": 1, "done": 1 },
      "byPriority": { "low": 0, "medium": 2, "high": 1 },
      "overdue": 0,
      "completionRate": 33
    },
    "upcoming": [
      {
        "id": "665f1c2a9b1e4a0012a1d001",
        "project": { "id": "665f1c2a9b1e4a0012a1c001", "name": "Garden redesign" },
        "title": "Order soil",
        "description": "Two bags for the raised beds",
        "status": "todo",
        "priority": "high",
        "dueDate": "2027-03-15",
        "completedAt": null,
        "createdAt": "2027-03-02T08:30:00.000Z",
        "updatedAt": "2027-03-02T08:30:00.000Z"
      }
    ],
    "recent": [
      {
        "id": "665f1c2a9b1e4a0012a1d001",
        "project": { "id": "665f1c2a9b1e4a0012a1c001", "name": "Garden redesign" },
        "title": "Order soil",
        "description": "Two bags for the raised beds",
        "status": "todo",
        "priority": "high",
        "dueDate": "2027-03-15",
        "completedAt": null,
        "createdAt": "2027-03-02T08:30:00.000Z",
        "updatedAt": "2027-03-02T08:30:00.000Z"
      }
    ]
  }
}
```

The `upcoming` and `recent` lists are shortened here.

- `completionRate` is a percentage, rounded down; `0` when there are no tasks.
- `overdue` counts unfinished tasks due before `today`.
- `upcoming` holds up to 5 unfinished tasks due on or after `today`, soonest first.
- `recent` holds up to 5 of the newest tasks.

**Errors**

| Status | When |
| --- | --- |
| 400 | `today` is not a valid date |
| 401 | Not signed in |

---

## Projects

A project's `status` is `planned`, `active` or `completed`.

### GET /api/projects

Lists all your projects. There is no pagination.

**Auth:** required. **Body:** none.

**Query**

| Parameter | Required | Rules |
| --- | --- | --- |
| `search` | No | Case-insensitive plain-text match on the name. Trimmed, at most 100 characters, no null bytes. |
| `status` | No | `planned`, `active` or `completed` |
| `sort` | No | `newest` (default), `oldest`, `name` (A–Z, ignoring case) or `dueDate` (soonest first, undated last) |

`GET /api/projects?status=active&search=garden&sort=dueDate`

**200**

```json
{
  "success": true,
  "projects": [
    {
      "id": "665f1c2a9b1e4a0012a1c001",
      "name": "Garden redesign",
      "description": "Raised beds and a new path",
      "status": "active",
      "dueDate": "2027-04-30",
      "createdAt": "2027-03-01T10:05:00.000Z",
      "updatedAt": "2027-03-01T10:05:00.000Z",
      "tasks": { "total": 3, "done": 1 }
    }
  ]
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | A query parameter is invalid |
| 401 | Not signed in |

### POST /api/projects

**Auth:** required. **Query:** none.

**Body**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `name` | string | Yes | Trimmed, 1–100 characters |
| `description` | string or null | No | Trimmed, at most 1000 characters. Default `""`; `null` is stored as `""`. |
| `status` | string | No | `planned`, `active` (default) or `completed` |
| `dueDate` | string or null | No | `YYYY-MM-DD`. `null` or `""` means no due date. |

```json
{ "name": "Garden redesign", "description": "Raised beds and a new path", "dueDate": "2027-04-30" }
```

**201** (no `tasks` counts)

```json
{
  "success": true,
  "project": {
    "id": "665f1c2a9b1e4a0012a1c001",
    "name": "Garden redesign",
    "description": "Raised beds and a new path",
    "status": "active",
    "dueDate": "2027-04-30",
    "createdAt": "2027-03-01T10:05:00.000Z",
    "updatedAt": "2027-03-01T10:05:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | Validation failed |
| 401 | Not signed in |

### GET /api/projects/:id

**Auth:** required. **Body:** none. **Query:** none.

**200**

```json
{
  "success": true,
  "project": {
    "id": "665f1c2a9b1e4a0012a1c001",
    "name": "Garden redesign",
    "description": "Raised beds and a new path",
    "status": "active",
    "dueDate": "2027-04-30",
    "createdAt": "2027-03-01T10:05:00.000Z",
    "updatedAt": "2027-03-01T10:05:00.000Z",
    "tasks": { "total": 3, "done": 1 }
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | `Invalid project ID` (in `errors.id`) |
| 401 | Not signed in |
| 404 | `Project not found` |

### PATCH /api/projects/:id

Changes only the fields you send.

**Auth:** required. **Query:** none.

**Body:** any of `name`, `description`, `status`, `dueDate`, with the same rules as [create](#post-apiprojects). At least one is required.

```json
{ "status": "completed", "dueDate": null }
```

**200** (no `tasks` counts)

```json
{
  "success": true,
  "project": {
    "id": "665f1c2a9b1e4a0012a1c001",
    "name": "Garden redesign",
    "description": "Raised beds and a new path",
    "status": "completed",
    "dueDate": null,
    "createdAt": "2027-03-01T10:05:00.000Z",
    "updatedAt": "2027-03-20T16:40:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | Invalid ID or body, or no fields (`errors.body`: `Provide at least one field to update`) |
| 401 | Not signed in |
| 404 | `Project not found` |

### DELETE /api/projects/:id

Deletes the project and all its tasks.

**Auth:** required. **Body:** none. **Query:** none.

**200**

```json
{ "success": true }
```

**Errors**

| Status | When |
| --- | --- |
| 400 | `Invalid project ID` |
| 401 | Not signed in |
| 404 | `Project not found` |

---

## Tasks

A task's `status` is `todo`, `in-progress` or `done`. Its `priority` is `low`, `medium` or `high`.

The server sets `completedAt` when a task becomes `done` and clears it when the status changes to something else.

### GET /api/tasks

Lists all your tasks. There is no pagination.

**Auth:** required. **Body:** none.

**Query**

| Parameter | Required | Rules |
| --- | --- | --- |
| `project` | No | A project ID. An ID that matches none of your tasks gives an empty list. |
| `status` | No | `todo`, `in-progress` or `done` |
| `priority` | No | `low`, `medium` or `high` |
| `overdue` | No | `true` returns unfinished tasks due before `today`. `false` applies no filter. |
| `today` | No | Your local date, `YYYY-MM-DD`. Defaults to the current UTC date. Only used with `overdue=true`. |
| `search` | No | Case-insensitive plain-text match on the title. Trimmed, at most 100 characters, no null bytes. |
| `sort` | No | `newest` (default), `dueDate` (soonest first, undated last) or `priority` (high first) |

Filters are combined. `GET /api/tasks?priority=high&overdue=true&today=2027-03-20`

**200**

```json
{
  "success": true,
  "tasks": [
    {
      "id": "665f1c2a9b1e4a0012a1d001",
      "project": { "id": "665f1c2a9b1e4a0012a1c001", "name": "Garden redesign" },
      "title": "Order soil",
      "description": "Two bags for the raised beds",
      "status": "todo",
      "priority": "high",
      "dueDate": "2027-03-15",
      "completedAt": null,
      "createdAt": "2027-03-02T08:30:00.000Z",
      "updatedAt": "2027-03-02T08:30:00.000Z"
    }
  ]
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | A query parameter is invalid |
| 401 | Not signed in |

### POST /api/tasks

**Auth:** required. **Query:** none.

**Body**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `project` | string | Yes | ID of one of your projects |
| `title` | string | Yes | Trimmed, 1–150 characters |
| `description` | string or null | No | Trimmed, at most 1000 characters. Default `""`. |
| `status` | string | No | `todo` (default), `in-progress` or `done` |
| `priority` | string | No | `low`, `medium` (default) or `high` |
| `dueDate` | string or null | No | `YYYY-MM-DD`. `null` or `""` means no due date. |

```json
{
  "project": "665f1c2a9b1e4a0012a1c001",
  "title": "Order soil",
  "description": "Two bags for the raised beds",
  "priority": "high",
  "dueDate": "2027-03-15"
}
```

**201**

```json
{
  "success": true,
  "task": {
    "id": "665f1c2a9b1e4a0012a1d001",
    "project": { "id": "665f1c2a9b1e4a0012a1c001", "name": "Garden redesign" },
    "title": "Order soil",
    "description": "Two bags for the raised beds",
    "status": "todo",
    "priority": "high",
    "dueDate": "2027-03-15",
    "completedAt": null,
    "createdAt": "2027-03-02T08:30:00.000Z",
    "updatedAt": "2027-03-02T08:30:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | Validation failed |
| 401 | Not signed in |
| 404 | `Project not found` |

### GET /api/tasks/:id

**Auth:** required. **Body:** none. **Query:** none.

**200**

```json
{
  "success": true,
  "task": {
    "id": "665f1c2a9b1e4a0012a1d001",
    "project": { "id": "665f1c2a9b1e4a0012a1c001", "name": "Garden redesign" },
    "title": "Order soil",
    "description": "Two bags for the raised beds",
    "status": "todo",
    "priority": "high",
    "dueDate": "2027-03-15",
    "completedAt": null,
    "createdAt": "2027-03-02T08:30:00.000Z",
    "updatedAt": "2027-03-02T08:30:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | `Invalid task ID` (in `errors.id`) |
| 401 | Not signed in |
| 404 | `Task not found` |

### PATCH /api/tasks/:id

Changes only the fields you send.

**Auth:** required. **Query:** none.

**Body:** any of `project`, `title`, `description`, `status`, `priority`, `dueDate`, with the same rules as [create](#post-apitasks). At least one is required. Setting `project` moves the task to another of your projects.

```json
{ "status": "done" }
```

**200**

```json
{
  "success": true,
  "task": {
    "id": "665f1c2a9b1e4a0012a1d001",
    "project": { "id": "665f1c2a9b1e4a0012a1c001", "name": "Garden redesign" },
    "title": "Order soil",
    "description": "Two bags for the raised beds",
    "status": "done",
    "priority": "high",
    "dueDate": "2027-03-15",
    "completedAt": "2027-03-14T17:20:00.000Z",
    "createdAt": "2027-03-02T08:30:00.000Z",
    "updatedAt": "2027-03-14T17:20:00.000Z"
  }
}
```

**Errors**

| Status | When |
| --- | --- |
| 400 | Invalid ID or body, or no fields (`errors.body`: `Provide at least one field to update`) |
| 401 | Not signed in |
| 404 | `Task not found`, or `Project not found` when moving to a project that isn't yours |

### DELETE /api/tasks/:id

**Auth:** required. **Body:** none. **Query:** none.

**200**

```json
{ "success": true }
```

**Errors**

| Status | When |
| --- | --- |
| 400 | `Invalid task ID` |
| 401 | Not signed in |
| 404 | `Task not found` |
