# EventHub — Event Ticket Booking System

EventHub is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) event ticket booking platform built with Test-Driven Development (TDD), clean layered architecture, and transaction-safe inventory management for the Incubyte Software Craftsperson Apprenticeship Assessment.

---

## Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [System Architecture](#system-architecture)
4. [Folder Structure](#folder-structure)
5. [Database Design](#database-design)
6. [API Documentation](#api-documentation)
7. [Local Installation & MongoDB Replica Set Setup](#local-installation--mongodb-replica-set-setup)
8. [Environment Variable Configuration](#environment-variable-configuration)
9. [Admin Account Setup](#admin-account-setup)
10. [Running Backend and Frontend Locally](#running-backend-and-frontend-locally)
11. [Testing Instructions & Actual Test Results](#testing-instructions--actual-test-results)
12. [Application Screenshots](#application-screenshots)
13. [CI/CD & Deployment Instructions](#cicd--deployment-instructions)
14. [Design Decisions & Known Limitations](#design-decisions--known-limitations)
15. [My AI Usage](#my-ai-usage)

---

## Features

- **Authentication & Role-Based Access Control (RBAC)**
  - Public registration (`user` role strictly enforced server-side; injected `role` fields are ignored).
  - Login with `bcryptjs` password verification, HS256 JWT issuance, and `express-rate-limit` brute-force protection.
  - Protected routes verify JWT signature/expiry and reload the live user role from MongoDB on every request.
  - Private environment-driven admin seeding script (`npm run seed:admin`).
- **Event Discovery & Multi-Filter Search**
  - Upcoming non-deleted events sorted chronologically by `dateTime` and `_id`.
  - Literal regex-escaped search by `name` and `venue`, exact `category`, IST (`+05:30`) date range, and integer paise price range (`minPrice` / `maxPrice`).
  - Strict Zod query validation rejecting unknown, malformed, or reversed filter ranges.
- **Transaction-Safe Ticket Booking & Seat Restoration**
  - Multi-document MongoDB transactions (`session.withTransaction`) prevent overbooking under concurrent requests and automatically roll back on failure.
  - Immutable `unitPrice` and `totalPrice` snapshots in integer **paise** prevent historical booking drift when event prices change.
  - Owner-only pre-start cancellation restores seats **exactly once** via conditional status transitions.
- **Admin Inventory & Event Management**
  - Create events, update event metadata (without direct `seatsAvailable` overwrites), allocate additional capacity via `add-seats` with cap enforcement, and soft-delete events.
  - Protects active bookings by rejecting event deletion or date rescheduling when active `confirmed` bookings exist (`409 Conflict`).
- **Professional Responsive UI**
  - Indigo & Dark Slate SaaS interface built with React, Tailwind CSS, Lucide icons, and React Hot Toast.
  - Duplicate-click guards, stale GET request cancellation via `AbortController`, and ambiguous network timeout locks prompting users to refresh and verify before retrying mutations.

---

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, React Hot Toast
- **Backend**: Node.js, Express.js (CommonJS), MongoDB & Mongoose 8, `bcryptjs`, `jsonwebtoken`, Zod, Helmet, CORS, `express-rate-limit`
- **Testing & Quality**: Jest, Supertest, `mongodb-memory-server` (`MongoMemoryReplSet`), Vitest, React Testing Library, Playwright (`playwright-core`), ESLint, Prettier
- **CI/CD & Hosting Targets**: GitHub Actions, MongoDB Atlas, Render (backend), Vercel (frontend)

---

## System Architecture

```
+-----------------------+        HTTPS / JSON        +---------------------------+
|   React + Vite SPA    | -------------------------> |   Express.js REST API     |
|  (sessionStorage JWT  |   Bearer JWT (HS256)       |  Helmet, CORS, RateLimit  |
|   + AuthProvider)     | <------------------------- |  Zod Validators           |
+-----------------------+                            +-------------+-------------+
                                                                   |
                                                       Controllers -> Services
                                                       (session.withTransaction)
                                                                   |
                                                                   v
                                                     +---------------------------+
                                                     | MongoDB Replica Set (rs0) |
                                                     |  Users | Events | Bookings|
                                                     +---------------------------+
```

- **Backend Layering**:
  - `routes/` attach authentication, role checks, and Zod request validation middleware.
  - `controllers/` extract validated inputs and return standardized JSON envelopes (`{ success, message?, ... }`).
  - `services/` encapsulate domain logic and MongoDB transactions.
  - `middleware/errorHandler.js` normalizes operational `AppError` instances, Mongoose/JWT errors, and production-safe `500` responses.
- **Frontend State & Networking**:
  - `AuthContext` persists `{ token, user }` in `sessionStorage` (`eventhub_session`).
  - `services/api.js` injects Bearer tokens automatically (unless `skipAuth: true` on login/register) and dispatches `eventhub:unauthorized` on protected `401` responses.

---

## Folder Structure

```text
EventHub/
├── .github/workflows/ci.yml        # GitHub Actions CI pipeline
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── jest.config.js
│   ├── package.json
│   ├── src/
│   │   ├── app.js                  # Express app factory (no network listener)
│   │   ├── server.js               # Env validation, MongoDB connection, HTTP listen
│   │   ├── config/                 # db.js, env.js
│   │   ├── constants/              # roles.js, eventCategories.js, bookingStatus.js
│   │   ├── controllers/            # authController.js, eventController.js, bookingController.js
│   │   ├── middleware/             # auth.js, errorHandler.js, validate.js
│   │   ├── models/                 # User.js, Event.js, Booking.js
│   │   ├── routes/                 # healthRoutes.js, authRoutes.js, eventRoutes.js, bookingRoutes.js
│   │   ├── scripts/                # seedAdmin.js
│   │   ├── services/               # authService.js, eventService.js, bookingService.js
│   │   ├── utils/                  # AppError.js, jwt.js, regex.js, transaction.js
│   │   └── validators/             # authValidator.js, eventValidator.js, bookingValidator.js
│   └── tests/
│       ├── helpers/db.js           # MongoMemoryReplSet lifecycle helper
│       ├── unit/                   # Validators, AppError, escapeRegex unit tests
│       └── integration/            # Auth, Events, Booking/Concurrency, History/Cancel tests
├── frontend/
│   ├── .env.example
│   ├── vercel.json                 # SPA rewrite configuration
│   ├── eslint.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── components/             # Navbar, Footer, Layout, EventCard, ModalDialog, BookingModal, CancelBookingModal, admin/*
│       ├── constants/auth.js
│       ├── context/                # AuthContext.jsx, authContextInstance.js
│       ├── hooks/useAuth.js
│       ├── pages/                  # Landing, Login, Register, Events, MyBookings, Admin, Forbidden, NotFound
│       ├── routes/                 # ProtectedRoute.jsx, AdminRoute.jsx
│       ├── services/               # api.js, authService.js, eventService.js, bookingService.js
│       ├── tests/                  # Vitest + RTL test suites
│       └── utils/formatters.js     # Paise/INR conversion, IST date bounds, error parsing
├── e2e/
│   ├── package.json
│   └── run-e2e.js                  # Real-browser Playwright lifecycle + screenshot script
├── prompts/                        # Complete unedited AI session transcripts
├── reports/                        # Captured test & coverage outputs
└── screenshots/                    # Real UI screenshots captured during E2E verification
```

---

## Database Design

### 1. `User`
- `name` (`String`, trimmed, 2–100 chars)
- `email` (`String`, trimmed, lowercase, unique index)
- `passwordHash` (`String`, `select: false`, stripped in `toJSON`)
- `role` (`'user' | 'admin'`, default `'user'`)
- `timestamps: true`

### 2. `Event`
- `eventCode` (`String`, trimmed, uppercase, unique index across all records including `isDeleted: true`)
- `name`, `venue`, `category` (`concert | conference | sports | theatre | workshop | other`)
- `dateTime` (`Date`, stored in UTC)
- `ticketPrice` (`Number`, safe integer in **paise**, `0` to `100000000`)
- `seatsAvailable` (`Number`, safe integer, `0` to `1000000`)
- `isDeleted` (`Boolean`, default `false`)
- Indexes: `{ eventCode: 1 }` (`unique`), `{ isDeleted: 1, dateTime: 1, _id: 1 }`, `{ isDeleted: 1, category: 1, dateTime: 1 }`

### 3. `Booking`
- `userId` (`ObjectId -> User`, immutable), `eventId` (`ObjectId -> Event`, immutable)
- `tickets` (safe integer `>= 1`, immutable)
- `unitPrice`, `totalPrice` (safe integers in **paise**, immutable snapshots at booking time)
- `bookedAt` (`Date`, immutable), `status` (`'confirmed' | 'cancelled'`), `cancelledAt` (`Date | null`)
- Indexes: `{ userId: 1, bookedAt: -1 }`, `{ eventId: 1, status: 1 }`

---

## API Documentation

Base URL: `/api`

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (`200` `{ status: "success", message: "EventHub API is running" }`) |
| `POST` | `/api/auth/register` | Public | Register user (`{ name, email, password }`), ignores injected role -> `201` |
| `POST` | `/api/auth/login` | Public (Rate Limited) | Login (`{ email, password }`) -> `200` `{ success, message, user, token }` |
| `GET` | `/api/events` | Bearer JWT | List upcoming non-deleted events sorted by `dateTime`, `_id` -> `200` |
| `GET` | `/api/events/search` | Bearer JWT | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` -> `200` |
| `POST` | `/api/events` | Admin | Create new event (ticketPrice in integer paise) -> `201` |
| `PUT` | `/api/events/:id` | Admin | Partial event update (blocks direct `seatsAvailable` overwrite; `409` if rescheduling with active bookings) -> `200` |
| `DELETE` | `/api/events/:id` | Admin | Soft delete event (`409` if active confirmed bookings exist) -> `200` |
| `POST` | `/api/events/:id/book` | Bearer JWT | Transactional booking (`{ tickets }`) with price snapshot -> `201` |
| `POST` | `/api/events/:id/add-seats` | Admin | Transactional seat allocation (`{ seats }`) within capacity cap -> `200` |
| `GET` | `/api/bookings/me` | Bearer JWT | List caller's bookings populated with `eventId`, newest first -> `200` |
| `POST` | `/api/bookings/:id/cancel` | Bearer JWT (Owner) | Transactional pre-start cancellation restoring seats once -> `200` |

**Standard Error Response**:
```json
{
  "success": false,
  "message": "Human-readable error explanation",
  "errors": [{ "field": "email", "message": "Invalid email address" }]
}
```
HTTP status codes: `400` validation/invalid ID, `401` missing/invalid/expired JWT, `403` role/ownership forbidden, `404` resource not found, `409` duplicate code / insufficient seats / past event / repeated cancel / conflict, `429` login rate limit, `500` server error.

---

## Local Installation & MongoDB Replica Set Setup

### Prerequisites
- **Node.js** 20+ (developed and verified on Node `v24.12.0`, CI targets Node `22`)
- **npm** 10+
- **MongoDB Community Server** (for local persistent storage; multi-document transactions require a **replica set**)

### Initialize Local MongoDB Replica Set (`rs0`)
1. Create a local data directory (e.g., `C:\data\db-rs0` or `/data/db-rs0`).
2. Start `mongod` with replica set enabled:
   ```bash
   mongod --replSet rs0 --dbpath /path/to/db-rs0 --port 27017
   ```
3. In a second terminal, connect via `mongosh` and initiate the replica set once:
   ```bash
   mongosh --eval "rs.initiate()"
   ```

### Install Dependencies
```bash
cd backend && npm ci
cd ../frontend && npm ci
```

---

## Environment Variable Configuration

Copy the `.env.example` templates and replace placeholder values privately (never commit real `.env` files):

### `backend/.env` (from `backend/.env.example`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/eventhub?replicaSet=rs0
JWT_SECRET=replace-with-random-secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-private-password
```

### `frontend/.env` (from `frontend/.env.example`)
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## Admin Account Setup

Public registration always creates standard `user` accounts. Provision an administrator account privately using `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`:

```bash
cd backend
npm run seed:admin
```

---

## Running Backend and Frontend Locally

```bash
# Terminal 1 — Start Backend API
cd backend
npm run dev

# Terminal 2 — Start Frontend Vite Dev Server
cd frontend
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Backend Health Check: `http://localhost:5000/api/health`

---

## Testing Instructions & Actual Test Results

Automated backend tests use `mongodb-memory-server` (`MongoMemoryReplSet`) and require **no** production database credentials.

### Run Backend Checks
```bash
cd backend
npm run lint
npm run format:check
npm run test:coverage
```

### Run Frontend Checks
```bash
cd frontend
npm run lint
npm run format:check
npm run test:coverage
npm run build
```

### Run Full-Stack Browser E2E (Optional Local Chrome/Edge)
```bash
cd e2e
npm ci
npm run e2e
```

### Actual Observed Results
Raw command outputs are archived in [`reports/`](reports/):
- **Backend (`reports/backend-test-report.txt`)**:
  - **10/10 test suites passed, 45/45 tests passed**
  - Coverage: **88.57% Statements | 72.63% Branches | 88.88% Functions | 88.68% Lines**
  - ESLint (`eslint .`) and Prettier (`prettier --check`) passed with exit code `0`.
- **Frontend (`reports/frontend-test-report.txt`)**:
  - **4/4 test files passed, 15/15 tests passed**
  - Coverage: **88.40% Statements | 74.56% Branches | 84.00% Functions | 88.40% Lines**
  - ESLint (`eslint .`), Prettier (`prettier --check`), and `vite build` passed with exit code `0`.
- **Full-Stack E2E (`reports/e2e-test-report.txt`)**:
  - Real Chromium browser test against isolated `MongoMemoryReplSet` + Express API + production `frontend/dist` **PASSED** (registration, search/filtering, ticket booking, My Bookings cancellation, admin login, and seat addition).

---

## Application Screenshots

Captured from the live full-stack Playwright run in [`screenshots/`](screenshots/):

### 1. Landing Page
![EventHub Landing Page](screenshots/01-landing.png)

### 2. Event Discovery & Multi-Filter Search
![Event Discovery Dashboard](screenshots/02-events-discovery.png)

### 3. Ticket Booking Modal
![Ticket Booking Modal](screenshots/03-booking-modal.png)

### 4. My Bookings & Cancellation
![My Bookings Dashboard](screenshots/04-my-bookings.png)

### 5. Admin Dashboard
![Admin Dashboard](screenshots/05-admin-dashboard.png)

---

## CI/CD & Deployment Instructions

### GitHub Actions
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push/PR to `main` (using Node 22 and `NODE_ENV=test` with test-only secrets):
- Backend job: `npm ci`, `npm run lint`, `npm run format:check`, `npm run test:coverage`, uploads `backend/coverage/`.
- Frontend job: `npm ci`, `npm run lint`, `npm run format:check`, `npm run test:coverage`, `npm run build`, uploads `frontend/coverage/`.

### Production Deployment
1. **MongoDB Atlas**:
   - Create a cluster (M0+ provides replica-set transaction support).
   - Create a least-privilege database user (`readWrite` on the `eventhub` database) and restrict Network Access IPs.
2. **Render (Backend Web Service)**:
   - Root Directory: `backend`
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Environment Variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, `CLIENT_URL=https://<your-vercel-domain>`
   - Seed admin once privately via Render Shell (`ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin`).
3. **Vercel (Frontend)**:
   - Root Directory: `frontend`
   - Framework Preset: `Vite` (Output Directory: `dist`, SPA rewrites configured via `frontend/vercel.json`)
   - Environment Variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`

---

## Design Decisions & Known Limitations

- **Integer Paise Storage**: All prices (`ticketPrice`, `unitPrice`, `totalPrice`) are stored as safe integers in paise to avoid IEEE-754 floating-point rounding drift. The frontend converts ₹ inputs to paise and formats outputs with `Intl.NumberFormat('en-IN')`.
- **Asia/Kolkata (`+05:30`) Date Handling**: Date filters and admin schedules anchor explicitly to `+05:30` and render in `Asia/Kolkata` (`IST`), while MongoDB stores canonical UTC timestamps.
- **Soft Delete & Conflict Policy**: Soft-deleting an event (`isDeleted: true`) preserves historical bookings and reserves the `eventCode` permanently. Deleting or rescheduling an event with active `confirmed` bookings is rejected (`409 Conflict`) to protect attendee commitments.
- **Session Token Storage Trade-off**: JWTs are stored in `sessionStorage` (`eventhub_session`) per handover specification, isolating sessions per tab and clearing on tab close, though like any browser-readable storage it remains exposed to XSS vulnerabilities if third-party scripts were compromised (mitigated by React escaping and Helmet headers; `HttpOnly` cookies would be a future hardening option).
- **Replica Set Requirement**: Because booking, cancellation, and seat additions use MongoDB transactions (`session.withTransaction`), running locally requires a replica-set `mongod` (`--replSet rs0`), not a standalone `mongod` instance.

---

## My AI Usage

### Tools Used
- **ChatGPT**: Used prior to implementation to structure the architecture blueprint, API contracts, edge-case acceptance checklist, and starter configuration templates (`EventHub_Handover`).
- **Antigravity**: Used interactively during development in a strict Red-Green-Refactor TDD workflow to scaffold backend/frontend modules, write unit/integration/RTL tests, implement transactional MongoDB services, verify lint/formatting/coverage, and run Playwright browser verification.

### How AI Impacted Development
- Accelerated boilerplate setup, schema/validator scaffolding, and comprehensive edge-case test generation (e.g., concurrent overbooking, transaction rollbacks, literal regex escaping, and ambiguous timeout handling).
- Every AI-generated slice was validated by running failing Red tests first, inspecting actual failures, implementing the smallest clean solution, verifying passing Green tests, and reviewing security/transaction invariants manually.
- Full unedited AI conversation transcripts are preserved in [`prompts/`](prompts/), and AI-assisted Git commits carry explicit `Co-authored-by:` trailers.

### Personal Reflection
Working with AI tools inside a strict Red-Green-Refactor workflow taught me that speed comes from discipline rather than skipping engineering checks. Instead of asking AI to generate the entire app at once, breaking EventHub into small vertical slices—writing failing Jest and Vitest tests first, inspecting the failure, implementing the minimal clean code, and reviewing each milestone—kept the architecture modular and easy to reason about. Pairing with AI also pushed me to think critically about production edge cases I might otherwise have overlooked, such as storing prices as integer paise, preserving immutable booking snapshots, escaping search regex input, handling concurrent seat updates with MongoDB transactions, and locking mutation retries on ambiguous network timeouts. Reviewing every test report, commit diff, and browser screenshot ensured I understood and own every line of the system.
