# BloodBridge — Blood Donation Platform (Server API)

REST API server for **BloodBridge**, a blood donation platform that connects donors with people who need blood. The API is built with **Express.js + TypeScript + MongoDB** in a modular pattern, authenticates requests with **Better Auth-issued JWTs**, enforces role/status permissions, handles **Stripe** funding payments, and powers the **AI Blood Donation Chatbot** with Google Gemini.

| | |
|---|---|
| **Project name** | BloodBridge API |
| **API base URL (production)** | https://blood-donetion-server.vercel.app/api/v1 |
| **Frontend live URL** | https://blood-donetion-client-omega.vercel.app |
| **Server repository** | https://github.com/arifulislam7979/blood-donetion-server |
| **Client repository** | https://github.com/arifulislam7979/blood-donetion-client |

---

## Purpose

This server is the backend of BloodBridge. It:

- Verifies Better Auth JWTs on every private API using the frontend's JWKS endpoint (no shared JWT secret).
- Enforces user roles (`donor`, `volunteer`, `admin`) and account status (`active`, `blocked`).
- Stores and serves blood donation requests with ownership rules, status transitions, filtering, and pagination.
- Manages users for admins (block/unblock, promote to volunteer/admin).
- Handles Stripe Checkout sessions and confirms paid funding records.
- Provides an AI blood donation chatbot endpoint with strict topic filtering, prompt-injection protection, and a safe offline fallback.

---

## Key Features

- **Modular Express architecture** — each domain is a module with routes, controller, service, interface, and Mongoose model.
- **JWT authentication** — `verifyJWT` middleware validates Better Auth JWTs with `jose` against the client's JWKS (`<CLIENT_URL>/api/auth/jwks`), maps claims to the current user in MongoDB, and rejects blocked users (`requireActiveUser`).
- **Role-based authorization** — `requireRole("admin")` for user management; donation request rules for donor/volunteer/admin; ownership checks for edit/delete.
- **User management** — public donor search; authenticated profile read/update; admin-only list, create, and status/role updates (block, unblock, make volunteer, make admin).
- **Donation requests** — public list of pending requests; create (blocked users rejected, status forced to `pending`); list own (donor) or all (admin/volunteer) with status filter + pagination; claim a pending request (`inprogress` with donor name/email stored, requester cannot claim own request); complete/cancel; edit/delete with ownership rules.
- **Funding with Stripe** — creates Stripe Checkout sessions, confirms paid sessions from Stripe (server-side verification), and lists verified paid fundings with total amount and pagination.
- **AI chatbot** — `POST /ai/chat` calls Google Gemini with a blood-donation-only system prompt, medical disclaimer, restricted-topic pre-filter, history sanitization, output sanitization, and a built-in fallback reply if the AI provider is unavailable.
- **CORS** — allows configured `CLIENT_URL` origin(s) plus local development origin, with `Authorization` header support.
- **Consistent JSON errors** — centralized 404 handler and error middleware with `{ success: false, message }` responses.

---

## Tech Stack

- **Runtime:** Node.js + **Express 5** + **TypeScript** (ESM)
- **Database:** MongoDB with **Mongoose** (same Atlas database used by Better Auth in the frontend)
- **Auth verification:** `jose` (remote JWKS verification of Better Auth JWTs)
- **Payments:** `stripe`
- **AI:** Google Gemini `generateContent` REST API (native `fetch`)

### npm packages used (server)

**Runtime dependencies**

| Package | Purpose |
|---|---|
| `express` | HTTP server and routing |
| `mongoose` | MongoDB schemas, models, and queries |
| `jose` | JWT verification using the frontend's remote JWKS |
| `cors` | Cross-origin request handling and allowed-origin configuration |
| `stripe` | Stripe Checkout and payment verification |
| `dotenv` | Loading environment variables |
| `jsonwebtoken` | JWT utility (installed dependency; active verification uses `jose`) |
| `zod` | Schema validation utility (installed dependency) |
| `bcryptjs` | Password hashing utility (installed dependency; Better Auth handles password hashing in the client app) |

**Dev dependencies:** `typescript`, `tsx` (dev runner / watch mode), `@types/node`, `@types/express`, `@types/cors`, `@types/bcryptjs`, `@types/jsonwebtoken`.

---

## Environment Variables

Create a `.env` file in the project root (never commit it).

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `PORT` | Yes | Port for the Express server (default `5000`; on Vercel the platform manages the port) |
| `CLIENT_URL` | Yes | Frontend origin used for CORS and JWKS lookup, e.g. `http://localhost:3000` (production: `https://blood-donetion-client-omega.vercel.app`). Comma-separated values are supported. |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key used to create/verify Checkout sessions |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key for the AI chatbot. If missing or invalid, the chatbot returns a safe built-in fallback answer. |
| `GEMINI_MODEL` | No | Overrides the Gemini model name (default: `gemini-3.5-flash-lite`, a verified current stable flash-lite model; set in `src/config/env.ts`) |

> No JWT secret is required here. The API fetches Better Auth's public keys from `<CLIENT_URL>/api/auth/jwks` and verifies tokens signed by the frontend.

---

## API Endpoints

Base path: `/api/v1`

### Users — `/api/v1/users`

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/search-donors` | Public | Search active donors by blood group / district / upazila with pagination |
| `POST` | `/` | Admin (JWT) | Create a user |
| `GET` | `/` | Admin (JWT) | List users with role/status, active/blocked filter and pagination |
| `PATCH` | `/:id/status-role` | Admin (JWT) | Admin actions: block, unblock, make-volunteer, make-admin |
| `GET` | `/:id` | Active user (JWT) | Read profile (self or admin) |
| `GET` | `/:id/contact` | Active user (JWT) | Reveal an active donor's contact email (signed-in members only) |
| `PATCH` | `/:id` | Active user (JWT) | Update profile/actions (self or admin; email is immutable) |

### Donation Requests — `/api/v1/donation-requests`

All routes below `GET /public` require a valid active-user JWT (`Authorization: Bearer <token>`).

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/public` | Public | Pending donation requests only, paginated |
| `POST` | `/` | Active user (JWT) | Create request (status forced to `pending`; blocked users rejected) |
| `GET` | `/` | Active user (JWT) | Donors see their own requests; admin/volunteer see all; supports `status` filter + pagination |
| `GET` | `/:id` | Active user (JWT) | View a request (owner or admin/volunteer rules) |
| `PATCH` | `/:id/status` | Active user (JWT) | Donor: claim pending → `inprogress` (not own request), complete/cancel in-progress; volunteer/admin: update status |
| `PATCH` | `/:id` | Active user (JWT) | Edit request (owner donor or admin; volunteers forbidden) |
| `DELETE` | `/:id` | Active user (JWT) | Delete request (owner donor or admin; volunteers forbidden) |

### Funding — `/api/v1/fundings`

All funding routes require a valid active-user JWT.

| Method | Path | Description |
|---|---|---|
| `POST` | `/create-checkout-session` | Create a Stripe Checkout session for a donation amount |
| `POST` | `/confirm` | Confirm a paid Stripe Checkout session and save the funding record |
| `GET` | `/` | List verified paid fundings with `totalAmount` and pagination |

### AI Chatbot — `/api/v1/ai`

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/chat` | Public | Blood donation Q&A chatbot with Gemini, topic restriction, prompt-injection filtering, and fallback reply |

Request body: `{ "message": "How should I prepare before donating blood?", "history": [{ "role": "user" | "model", "content": "..." }] }`

Response: `{ "success": true, "reply": "...", "fallback": false, "refused": false }`

The API never returns raw provider errors to clients. When Gemini is missing or fails, it logs structured, secret-free diagnostics to the server console (for example in Vercel function logs) such as `{"model":"gemini-3.5-flash-lite","httpStatus":400,"errorStatus":"INVALID_ARGUMENT","reason":"API_KEY_INVALID","hint":"GEMINI_API_KEY is invalid or revoked..."}` and then serves the safe fallback reply with `fallback: true`. API keys are redacted from all log messages.

---

## Project Structure

```
src/
  app.ts                 Express app, CORS, JSON parsing, routes, error handlers
  index.ts               Database connection + server startup
  config/
    env.ts               Environment variable loading/normalization
    database.ts          MongoDB connection helper
  middleware/
    auth.ts              verifyJWT, requireActiveUser, requireRole, getActiveUser
    error-handler.ts     Central error handler
    not-found.ts         404 JSON handler
  modules/
    users/               User model/interface/service/controller/routes
    donation-requests/   Request model/interface/service/controller/routes
    fundings/            Funding model/interface/service/controller/routes + stripe helper
    ai/                  Chatbot controller/routes/service (Gemini + filters + fallback)
  routes/index.ts        Mounts /users, /donation-requests, /fundings, /ai
  utils/                 HttpError + pagination helpers
```

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Create .env from .env.example and fill in real values
copy .env.example .env

# 3. Run in development (watch mode)
npm run dev

# 4. Build and run production output
npm run build
npm run start
```

Local API: `http://localhost:5000/api/v1`  
The frontend must be running at the origin configured in `CLIENT_URL` (default `http://localhost:3000`) so JWKS and CORS work.

---

## Authentication Flow

1. The user signs in on the Next.js frontend (Better Auth, MongoDB adapter).
2. The frontend requests a short-lived JWT from its own Better Auth JWT plugin (`/api/auth/token`) and sends it as `Authorization: Bearer <token>` to this API.
3. This API verifies the token signature/issuer/audience with `jose` against `<CLIENT_URL>/api/auth/jwks`, loads the user from MongoDB by token subject, and attaches the current role/status to the request.
4. `requireActiveUser` rejects blocked accounts; `requireRole("admin")` guards admin-only routes; controllers enforce ownership and role rules for donation requests.

---

## Related Repository

Frontend (Next.js App Router + Better Auth + shadcn/ui + Stripe checkout):  
https://github.com/arifulislam7979/blood-donetion-client
