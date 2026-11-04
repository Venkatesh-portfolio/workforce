# WORKFORCE test credentials (LOCAL DEV / PREVIEW DATABASE ONLY — seeded by server/src/database/seeds/seed.ts)

Preview URL: https://6b6ac538-9e59-4e8f-a0d6-08dba82b4d8b.preview.emergentagent.com (Vite on :3000, Express API on :8001 under /api)

| Role | Email | Password | Phone |
|---|---|---|---|
| SUPER_ADMIN (founder) | founder@workforce.local | FounderPass123! | +919876543200 |
| ADMIN | admin@workforce.local | AdminPass123! | +919876543210 |
| EMPLOYER | employer@workforce.local | EmployerPass123! | +919876543211 |
| WORKER | worker@workforce.local | WorkerPass123! | +919876543220 |
| WORKER | suresh@workforce.local | WorkerPass123! | +919876543221 |

Mobile OTP login: in development (SMS_OTP_PROVIDER=mock_testing) the 6-digit code is shown on screen in a "DEVELOPMENT MODE" box.
Max 3 OTP requests per phone per 15 min.

Login routes after auth: WORKER → /worker, EMPLOYER → /employer, ADMIN → /admin, SUPER_ADMIN → /superadmin.
