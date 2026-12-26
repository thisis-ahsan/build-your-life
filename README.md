# Build Your Life

A production-ready social productivity and habit-tracking app. Friends create private rooms, set daily and weekly goals, build streaks with earned freezes, earn XP, and compete on room leaderboards — while keeping their individual goal descriptions private.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, TailwindCSS, Framer Motion, Lucide icons, React Router |
| Backend | Node.js, Express, Zod validation, Helmet, CORS, express-rate-limit |
| Database | MongoDB via Mongoose |
| Auth | bcryptjs (cost 12) + JWT (httpOnly cookie + Bearer token) |

## Quick Start

### Prerequisites
- Node.js >= 18
- MongoDB >= 6 running locally (or a MongoDB Atlas connection string)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Edit `.env` and set at minimum:
- `MONGODB_URI` — your MongoDB connection string
- `JWT_SECRET` — a long random string (required in production)
- `CLIENT_URL` — frontend origin (default `http://localhost:5173`)

### 3. Run in development
```bash
npm run dev
```
Starts the API on `http://localhost:5000` and the Vite client on `http://localhost:5173`. The Vite dev server proxies `/api` to the backend.

### 4. Production build
```bash
npm run build
npm start
```
Serve the `client/dist` directory behind a static host/reverse proxy that forwards `/api` to the Express server on `PORT`.

### 5. Database setup
MongoDB requires no manual migrations — Mongoose creates collections and indexes automatically on first use. Unique indexes enforce no duplicate memberships, goal titles, completions, XP rewards, or freeze events.

To run a local MongoDB with Docker:
```bash
docker run -d --name byl-mongo -p 27017:27017 mongo:7
```

### 6. Tests & lint
```bash
npm test          # unit + API integration tests (uses mongodb-memory-server)
npm run lint      # client ESLint + server syntax check
```
Tests download an isolated MongoDB binary on first run via `mongodb-memory-server`; no local MongoDB instance is needed for `npm test`.

## Architecture

```
├── .env.example
├── package.json              # npm workspaces + dev/build/test scripts
├── server/
│   └── src/
│       ├── app.js            # Express app wiring
│       ├── index.js          # Server entrypoint
│       ├── config/           # env, database connection
│       ├── models/           # User, Room, Membership, Invitation, Goal,
│       │                     # DailyCompletion, WeeklyCompletion,
│       │                     # StreakState, StreakFreeze, XpTransaction
│       ├── middleware/       # auth, validation, error handling
│       ├── utils/            # timezone, xp, streak, ids, locks, schemas
│       ├── services/         # auth, room, goal, streak, xp, progress, achievements
│       └── routes/           # auth, user, room, goal endpoints
└── client/
    └── src/
        ├── api/              # typed-by-convention API client
        ├── context/          # Auth, Room, Toast providers
        ├── components/       # Layout, splash, modals, goal cards, badges, guards
        ├── pages/            # Auth, Onboarding, Dashboard, Goals, Rooms,
        │                     # Leaderboard, Profile, JoinRoom, NotFound
        └── utils/            # XP preview, formatting, constants
```

## Core Rules & Mechanics

### Timezone & Date Boundaries
- Every user has an IANA timezone (detected at registration, editable in Profile).
- Date keys (`YYYY-MM-DD`) and week keys (Monday of the local week) are computed on the server using `Intl.DateTimeFormat` in the **user's own timezone**.
- Daily completions reset at the user's local midnight; weekly goals follow a Monday–Sunday local cycle.
- Daily goal **definitions** can only be created, edited, or removed between **10 PM and 5 AM local time**. New rooms grant a **4-hour setup window** starting when you add your first daily goal in that room, during which daily goal definitions are freely editable. Initial goals during onboarding are exempt so new users can start immediately. Checking/unchecking goals is always allowed.

### Streaks & Freezes
- A day with at least one completed daily goal (in any of the user's rooms) is an **active day**.
- Consecutive active days build the daily streak; unchecking a completion recalculates the streak.
- Every 7th consecutive active day earns **1 streak freeze** (unlimited accumulation).
- On a missed day, one unused freeze is consumed automatically to protect the streak. A freeze-protected day preserves the streak but does not count as an active day. When no freeze remains, a missed day resets the streak.
- Streaks are computed on the backend from the full completion history whenever data changes or a new local day begins; the freeze ledger is reconciled idempotently.

### XP
- XP is **always** calculated on the backend from difficulty + estimated effort; client-submitted XP is ignored.
- Daily: `base { easy: 10, medium: 20, hard: 35 } + min(15, floor(minutes / 15) * 3)` capped at **50 XP**.
- Weekly: `base { easy: 40, medium: 80, hard: 130 } + min(70, floor(minutes / 60) * 10)` capped at **200 XP**.
- Each completion writes exactly one `XpTransaction` protected by a unique `(userId, roomId, goalId, periodKey)` index. Duplicate completions or XP rewards are impossible; unchecking removes both completion and XP transaction.

### Rooms, Isolation & Privacy
- Registration creates a private personal space (`type: "personal"`) that cannot be shared.
- Social rooms have shareable invitation links (`/join/:code`) with capped uses, expiry, and owner-only revocation. Each room's goals stay in that room — nothing is copied from your personal space when creating or joining a room.
- Room owners can edit the room name/description and delete the room (with typed-name confirmation and a warning that all members' progress in that room will be erased). Non-owner members can leave a room. Personal spaces cannot be deleted or left.
- All room-scoped reads require an active `Membership`; non-members receive `403`.
- Room dashboards and leaderboards expose only **completion counts, streaks, freezes, and room XP** — never another member's goal titles or descriptions. Other members' daily progress reflects their current local day only.
- Room leaderboards count XP earned **within that specific room only**.

### Onboarding
1. Register with email + password (timezone captured automatically).
2. Profile: full name, gender, date of birth, ambition (including "I don't know yet"), timezone.
3. Define initial daily goals (at least one).
4. Interactive feature walkthrough, then finish onboarding.

## API Overview

All protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Register, create personal space, return JWT |
| POST | `/api/auth/login` | Login, set auth cookie, return JWT |
| POST | `/api/auth/logout` | Clear auth cookie |
| GET | `/api/auth/me` | Current user |
| PUT | `/api/me/profile` | Save profile / onboarding profile |
| PATCH | `/api/me/timezone` | Update timezone |
| POST | `/api/me/onboarding/daily-goals` | Add initial daily goals |
| POST | `/api/me/onboarding/complete` | Finalize onboarding |
| GET | `/api/me/overview` | Total XP, streak, achievements |
| GET | `/api/me/xp-history` | XP transaction ledger |
| GET | `/api/me/streak-history` | Freeze earn/consume ledger |
| GET | `/api/rooms` | List user's rooms |
| POST | `/api/rooms` | Create social room + first invite |
| PATCH | `/api/rooms/:roomId` | Owner edits room name/description |
| DELETE | `/api/rooms/:roomId` | Owner deletes room (`{ confirmName }` required) |
| POST | `/api/rooms/:roomId/leave` | Member leaves a social room |
| GET | `/api/rooms/:roomId/dashboard` | Room progress & member counts |
| GET | `/api/rooms/:roomId/leaderboard` | Room leaderboard |
| GET/POST | `/api/rooms/:roomId/invitations` | List / create invite links |
| DELETE | `/api/rooms/:roomId/invitations/:id` | Revoke invite |
| GET | `/api/invitations/:code` | Public invite preview |
| POST | `/api/invitations/:code/join` | Join room |
| GET/POST | `/api/rooms/:roomId/goals?type=daily\|weekly` | List / create goals |
| PATCH/DELETE | `/api/rooms/:roomId/goals/:goalId` | Edit / archive goal |
| PUT | `/api/rooms/:roomId/goals/:goalId/completion` | Toggle completion (`{ completed }`) |

## Security
- bcrypt password hashing, JWT signing with expiry, httpOnly `SameSite=Lax` auth cookie set on login/register (plus Bearer token support), rate limiting on auth & invite endpoints.
- Helmet security headers, CORS allowlist, Zod input validation, server-side authorization on every resource.
- No secrets are exposed to the client; all XP and streak values are server-authoritative.
