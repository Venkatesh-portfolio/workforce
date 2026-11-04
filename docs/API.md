# WORKFORCE API Reference (summary)

Base path `/api`. Auth: `Authorization: Bearer <access token>` (30 min). Refresh: HttpOnly cookie `wf_refresh` (web) or `refreshToken` body (native).
Errors: `{ "error": "message" }` (+ `details` for validation). Rate limits return 429 with `Retry-After`.

| Area | Endpoints |
|---|---|
| Health | `GET /health`, `GET /health/live` |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/otp/request {phone}`, `POST /auth/otp/verify {challengeId, code}`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`, `GET /auth/me`, `POST /auth/password/reset-request`, `POST /auth/password/reset`, `POST /auth/pin/reset-request`, `POST /auth/pin/reset`, `POST/GET /auth/account/deletion-request` |
| Meta / categories | `GET /meta/skills`, `GET /meta/locations` (alias `/categories/*`) |
| Workers | `GET /workers` (auth), `GET /workers/:id`, `PUT /workers/me`, `PUT /workers/me/availability` |
| Employers | `GET /employers/:id`, `PUT /employers/me` |
| Jobs | `GET /jobs?location_id&min_wage&date&category`, `GET /jobs/:id`, `GET /jobs/my-jobs`, `POST /jobs` (auto-dispatch unless `auto_dispatch:false`), `PUT /jobs/:id`, `POST /jobs/:id/cancel`, `POST /jobs/parse-nl`, `POST /jobs/generate-description` |
| Matching | `GET /matches/job/:jobId`, `GET /matches/worker/my-matches` |
| Dispatch | `POST /dispatch/jobs/:id` (next round), `GET /dispatch/jobs/:id` (status/events), `GET /dispatch/my-live-offers` |
| Offers | `POST /offers/send`, `POST /offers/:id/accept`, `POST /offers/:id/reject`, `GET /offers/worker`, `GET /offers/employer` |
| Bookings & attendance | `GET /bookings/worker`, `GET /bookings/employer`, `POST /bookings/:id/start`, `POST /bookings/:id/complete`, `POST /attendance/bookings/:id/check-in|check-out|confirm-complete`, `POST /attendance/bookings/:id/cancel`, `GET /attendance/bookings/:id` |
| Payments / subscriptions | `GET /payments`, `POST /payments/:id/confirm` (demo record), `GET /memberships/me`, `POST /memberships/create-order`, `POST /memberships/verify-payment`, `POST /memberships/webhook/razorpay` (alias `/subscriptions/*`) |
| Reviews / disputes | `POST /ratings` (alias `/reviews`), `GET /ratings/user/:id`, `POST /disputes`, `GET /disputes`, `POST /disputes/:id/resolve` (alias `/complaints`) |
| Notifications & consent | `GET /notifications`, `PUT /notifications/:id/read`, `PUT /notifications/read-all`, `GET/PUT /preferences/notifications`, `POST /preferences/devices` |
| AI / voice agent | `POST /ai/assistant/chat`, `GET /ai/workflows` (alias `/voice-agent/*`) |
| IVR / telephone | `GET /ivr/prompt`, `POST /ivr/keypad`, `POST /telephone/simulate/incoming|dtmf`, `POST /telephone/call-worker` (employer/admin), `GET /telephone/status`, `GET|POST /telephone/webhook/call|dtmf|status`, `GET/PUT /telephone/worker/settings`, `GET /telephone/worker/history`, `GET /telephone/admin/metrics` |
| Support | `POST/GET /support/tickets`, `GET /support/tickets/:id`, `POST /support/tickets/:id/messages`, `PUT /support/tickets/:id/status` (admin), `GET /support/analytics` (admin) |
| Admin | `GET /admin/metrics`, `GET /admin/users`, `PUT /admin/users/:id/status`, `GET /admin/pending-verifications`, `PUT /admin/verify/:userId`, `GET /admin/disputes`, `GET /admin/audit-logs` |
| Super Admin | `GET /superadmin/overview`, `GET /superadmin/operations`, `GET /superadmin/analytics?period=day|week|month`, `GET /superadmin/settings`, `PUT /superadmin/settings/:key {value}`, `PUT /superadmin/users/:id/role` |

Realtime (Socket.IO, path `/api/socket.io`, `auth: { token }`): `offer:new`, `offer:expired`, `offer:withdrawn`, `notification`, `dispatch:update`, `booking:update`.
