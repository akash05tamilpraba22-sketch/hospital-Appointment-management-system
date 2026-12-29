# MediCare Secure — Security Implementation & Test Report

## Implemented Safeguards

1. **Password Security**: `Argon2id` hashing via `argon2-cffi` (`time_cost=2`, `memory_cost=65536`, `parallelism=4`) with a 10–128 character complexity policy.
2. **JWT Sessions & Revocation**: Short-lived access tokens (15 min) + rotating refresh tokens (7 days) with unique `jti` claims checked against PostgreSQL `revoked_tokens`. Frontend holds tokens strictly in JS memory — never `localStorage` or `sessionStorage`.
3. **Brute-Force Protection**: Failed sign-ins recorded in `login_attempts`; temporary account lockout triggered after 5 failed attempts (`423 Locked`).
4. **Role-Based Access Control & Ownership Checks**: FastAPI dependencies enforce `patient`, `doctor`, and `admin` permissions server-side, plus resource ownership validation on appointments, prescriptions, medical records, QR tokens, and video consultation rooms.
5. **OTP & MFA**: 6-digit OTPs hashed with SHA-256 before storage (`otp_verifications`) with expiry and attempt limits. Optional TOTP MFA via `pyotp`.
6. **QR Check-In Security**: Cryptographically random opaque tokens hashed with SHA-256 in `qr_checkins`. Zero patient or medical data inside QR codes. One-time redemption enforced with expiry checks and audit logging of duplicate scan attempts.
7. **WebRTC Room Security**: Unpredictable CSPRNG `room_reference` tokens, expiry validation, and JWT-authenticated WebSocket signaling limited strictly to the assigned patient and doctor. Recording disabled by default.
8. **File Upload Validation**: Extension allowlist (`.pdf`, `.png`, `.jpg`, `.jpeg`), MIME check, size cap (`5 MB`), magic-byte signature verification, randomized storage key, and path confinement check.
9. **API Hardening**: Parameterized SQLAlchemy ORM queries, Pydantic v2 input validation, strict CORS allowlist (never wildcard with credentials), `SlowAPI` rate limiting (`120/minute` default), security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `CSP`, `HSTS` in production), and safe global error handling.
10. **Audit Logging**: Records login events, failures, appointment changes, record access, QR check-in attempts, and admin actions while scrubbing sensitive keys (`password`, `token`, `otp`, `secret`, `jwt`).

## Security Test Suite Status (`backend/tests/test_security.py`)

> **Important**: `pytest`, `fastapi`, and `sqlalchemy` are not installed in this preview container, so none of the automated backend tests below have been executed here. Run `cd backend && pytest -v tests/test_security.py` locally after installing dependencies.

| # | Test Case | Status in Preview Environment |
|---|-----------|-------------------------------|
| 1 | Invalid login returns `401` | Implemented — Not executed here |
| 2 | Missing auth token returns `401` | Implemented — Not executed here |
| 3 | Expired JWT returns `401` | Implemented — Not executed here |
| 4 | Patient accessing admin API returns `403` | Implemented — Not executed here |
| 5 | Unauthorized doctor endpoint returns `403` | Implemented — Not executed here |
| 6 | IDOR appointment read attempt returns `403` | Implemented — Not executed here |
| 7 | SQL injection in doctor search returns empty list | Implemented — Not executed here |
| 8 | XSS-safe JSON API responses | Implemented — Not executed here |
| 9 | Repeated failed logins trigger `423 Locked` | Implemented — Not executed here |
| 10 | Expired OTP rejected with `400` | Implemented — Not executed here |
| 11 | Duplicate appointment slot booking returns `409` | Implemented — Not executed here |
| 12 | Duplicate QR check-in returns `409` | Implemented — Not executed here |
| 13 | Unauthorized video room access returns `403` | Implemented — Not executed here |
| 14 | Invalid `.exe` file upload rejected with `400` | Implemented — Not executed here |
